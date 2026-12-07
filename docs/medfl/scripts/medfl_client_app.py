# medfl_client_app.py
"""
MEDfl client app: a small window that runs the MEDfl agent of ONE client site and shows what happens on it.

It replaces the black console of the agent. Start it with the folder of the site:

    pythonw medfl_client_app.py --site C:\\medfl                         (Windows, no console)
    pythonw medfl_client_app.py --site C:\\medfl_sites\\eicu-site-02
    python3 medfl_client_app.py --site ~/medfl                           (Linux / macOS)

The site folder is the one made by the setup script (or by hand for the other sites of the same machine):
it holds medfl_agent.py, medfl_agent.json (site name, coordinator address, study token), data\\ and logs\\.

The app
  - starts the agent automatically, without any console window, and restarts it if it stops unexpectedly;
  - shows the agent log (logs/agent.log) and the training log of the MEDfl client (logs/client.log);
  - turns the agent messages into statuses (MEDfl setup, connection, training);
  - stops the agent and everything it started (its copy in the site Python environment, the MEDfl client)
    with the Stop button or when the window is closed.

Requires, in the Python that runs the app: customtkinter, psutil (and Pillow for the optional logo.png).
"""
import argparse
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
import tkinter as tk
from tkinter import messagebox
from tkinter.constants import END

try:
    import customtkinter as ctk
    import psutil
except ImportError as missing:
    # without a console the error would be invisible: show it in a plain Tk box
    root = tk.Tk()
    root.withdraw()
    messagebox.showerror(
        "MEDfl client",
        f"A package is missing: {missing.name}\n\nInstall it with:\n  py -m pip install customtkinter psutil pillow",
    )
    sys.exit(1)

try:
    from PIL import Image
    PIL_OK = True
except Exception:
    PIL_OK = False

APP_TITLE = "MEDfl client"
HERE = os.path.dirname(os.path.abspath(__file__))
LOGO_PATH = os.path.join(HERE, "logo.png")
LOGO_SIZE = (18, 18)

TS_REFRESH_MS = 5000          # Tailscale poll interval
TS_TIMEOUT_SEC = 4            # per Tailscale CLI call
TS_ADMIN_URL = "https://login.tailscale.com/admin/machines"
RESTART_DELAY_MS = 60_000     # restart of the agent after an unexpected stop (as the scheduled task did)
DATA_REFRESH_MS = 3000        # check of the data files
TAIL_POLL_SEC = 0.5           # log files polling
HISTORY_LINES = 30            # lines of the previous run shown at start
MAX_LOG_LINES = 5000          # lines kept in each log view

# Windows: start console programs without opening a console window
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0

COLOR_GRAY = "#9ca3af"
COLOR_GREEN = "#22c55e"
COLOR_RED = "#ef4444"
COLOR_AMBER = "#f59e0b"
COLOR_BLUE = "#3b82f6"

ctk.set_appearance_mode("System")
ctk.set_default_color_theme("blue")


# ----------------------------------------------------------------------------------------------------------------
# Site
# ----------------------------------------------------------------------------------------------------------------

def default_site_dir():
    """The folder of the app when it holds a site, else the folder of the first site of the machine."""
    if os.path.exists(os.path.join(HERE, "medfl_agent.json")):
        return HERE
    return r"C:\medfl" if os.name == "nt" else os.path.expanduser("~/medfl")


def same_path(a, b):
    try:
        return os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b))
    except Exception:
        return False


class Site:
    """Paths and settings of one client site, read from its medfl_agent.json (as the agent does)."""

    def __init__(self, folder):
        self.folder = os.path.abspath(os.path.expanduser(folder))
        self.agent_script = os.path.join(self.folder, "medfl_agent.py")
        self.config_path = os.path.join(self.folder, "medfl_agent.json")
        self.error = None
        self.config = {}
        if not os.path.exists(self.agent_script):
            self.error = f"medfl_agent.py not found in {self.folder}"
        elif not os.path.exists(self.config_path):
            self.error = f"medfl_agent.json not found in {self.folder}"
        else:
            try:
                with open(self.config_path, encoding="utf-8-sig") as f:
                    self.config = json.load(f) or {}
            except Exception as e:
                self.error = f"cannot read {self.config_path}: {e}"
        self.site_id = self.config.get("agent_id") or os.path.basename(self.folder)
        self.ctrl_url = self.config.get("ctrl_url") or "(default of the agent)"
        self.base = self.config.get("base_dir") or self.folder
        self.data_dir = os.path.join(self.base, "data")
        self.logs_dir = os.path.join(self.base, "logs")
        self.agent_log = os.path.join(self.logs_dir, "agent.log")
        self.client_log = os.path.join(self.logs_dir, "client.log")
        self.lock_path = os.path.join(self.base, "run", "client_app.lock")


def console_python():
    """python.exe next to pythonw.exe: the agent is a console program (it gets a hidden console, so the
    programs it starts in turn stay hidden too)."""
    exe = sys.executable
    if os.name == "nt" and os.path.basename(exe).lower() == "pythonw.exe":
        candidate = os.path.join(os.path.dirname(exe), "python.exe")
        if os.path.exists(candidate):
            return candidate
    return exe


def site_agent_processes(agent_script, exclude=()):
    """Running agents of this site: processes whose command line runs its medfl_agent.py."""
    found = []
    for p in psutil.process_iter(attrs=["pid", "cmdline"]):
        try:
            if p.info["pid"] in exclude:
                continue
            cmd = p.info.get("cmdline") or []
            if any(same_path(arg, agent_script) for arg in cmd[1:3]):
                found.append(p)
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
        except Exception:
            continue
    return found


def kill_tree(root_procs, timeout=5.0):
    """Stops processes and all their children (the agent, its copy in the site venv, the MEDfl client)."""
    procs = []
    for p in root_procs:
        try:
            procs.extend(p.children(recursive=True))
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
        procs.append(p)
    for p in procs:
        try:
            p.terminate()
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    _, alive = psutil.wait_procs(procs, timeout=timeout)
    for p in alive:
        try:
            p.kill()
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return len(procs)


def acquire_lock(site):
    """One app per site: a second one would stop the agent of the first. Returns the PID of the app
    already open for this site, or None when the lock is taken."""
    try:
        os.makedirs(os.path.dirname(site.lock_path), exist_ok=True)
        if os.path.exists(site.lock_path):
            with open(site.lock_path, encoding="utf-8") as f:
                pid = int((f.read() or "0").strip() or 0)
            if pid and pid != os.getpid() and psutil.pid_exists(pid):
                try:
                    cmd = " ".join(psutil.Process(pid).cmdline())
                except (psutil.NoSuchProcess, psutil.AccessDenied):
                    cmd = ""
                if os.path.basename(__file__) in cmd:
                    return pid
        with open(site.lock_path, "w", encoding="utf-8") as f:
            f.write(str(os.getpid()))
    except Exception:
        pass
    return None


def release_lock(site):
    try:
        with open(site.lock_path, encoding="utf-8") as f:
            if (f.read() or "").strip() == str(os.getpid()):
                os.remove(site.lock_path)
    except Exception:
        pass


# ----------------------------------------------------------------------------------------------------------------
# Log files
# ----------------------------------------------------------------------------------------------------------------

class LogTailer:
    """Follows a log file (like tail -f) in a thread: on_line(tag, line, live) for each new line.
    The last lines already in the file are sent first with live=False."""

    def __init__(self, path, tag, on_line, history=HISTORY_LINES):
        self.path, self.tag, self.on_line, self.history = path, tag, on_line, history
        self._stop = threading.Event()
        threading.Thread(target=self._loop, daemon=True).start()

    def stop(self):
        self._stop.set()

    def _loop(self):
        pos = 0
        pending = b""
        if os.path.exists(self.path):
            try:
                size = os.path.getsize(self.path)
                with open(self.path, "rb") as f:
                    f.seek(max(0, size - 64 * 1024))
                    last = f.read().decode("utf-8", "replace").splitlines()[-self.history:]
                for line in last:
                    self.on_line(self.tag, line, False)
                pos = size
            except Exception:
                pos = 0
        while not self._stop.is_set():
            try:
                if os.path.exists(self.path):
                    size = os.path.getsize(self.path)
                    if size < pos:  # file truncated or recreated
                        pos, pending = 0, b""
                    if size > pos:
                        with open(self.path, "rb") as f:
                            f.seek(pos)
                            chunk = f.read(size - pos)
                        pos += len(chunk)
                        data = pending + chunk
                        lines = data.split(b"\n")
                        pending = lines.pop()  # incomplete last line
                        for raw in lines:
                            self.on_line(self.tag, raw.decode("utf-8", "replace").rstrip("\r"), True)
                else:
                    pos, pending = 0, b""
            except Exception:
                pass
            self._stop.wait(TAIL_POLL_SEC)


# ----------------------------------------------------------------------------------------------------------------
# Tailscale
# ----------------------------------------------------------------------------------------------------------------

def _find_tailscale_bin():
    exe = shutil.which("tailscale")
    if exe:
        return exe
    if os.name == "nt":
        for p in (r"C:\Program Files\Tailscale\tailscale.exe", r"C:\Program Files (x86)\Tailscale\tailscale.exe"):
            if os.path.exists(p):
                return p
    if sys.platform == "darwin":
        for p in ("/Applications/Tailscale.app/Contents/MacOS/Tailscale", "/opt/homebrew/bin/tailscale", "/usr/local/bin/tailscale"):
            if os.path.exists(p):
                return p
    for p in ("/usr/bin/tailscale", "/usr/local/bin/tailscale", "/bin/tailscale", "/snap/bin/tailscale"):
        if os.path.exists(p):
            return p
    return None


def _run(cmd, timeout=TS_TIMEOUT_SEC):
    """Runs a command without a console window; returns (rc, stdout, stderr)."""
    p = None
    try:
        p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL,
                             text=True, creationflags=NO_WINDOW)
        out, err = p.communicate(timeout=timeout)
        return p.returncode, (out or "").strip(), (err or "").strip()
    except subprocess.TimeoutExpired:
        try:
            p.kill()
        except Exception:
            pass
        return 124, "", "timeout"
    except FileNotFoundError:
        return 127, "", "not found"
    except Exception as e:
        return 1, "", str(e)


def tailscale_status():
    ts = _find_tailscale_bin()
    st = {"installed": bool(ts), "connected": False, "needs_login": False, "device": None, "tailnet": None,
          "ips": [], "peers": None, "error": None}
    if not ts:
        return st
    rc, out, err = _run([ts, "status", "--json"])
    if rc == 0 and out:
        try:
            data = json.loads(out)
            backend = (data.get("BackendState") or "").lower()
            me = data.get("Self") or {}
            st["needs_login"] = backend == "needslogin"
            st["connected"] = backend == "running"
            st["device"] = me.get("HostName") or me.get("DNSName")
            st["ips"] = me.get("TailscaleIPs") or []
            st["tailnet"] = (data.get("CurrentTailnet") or {}).get("Name") or data.get("MagicDNSSuffix")
            peers = data.get("Peer") or {}
            st["peers"] = len(peers) if isinstance(peers, (dict, list)) else None
        except Exception as e:
            st["error"] = f"json: {e}"
    else:
        st["needs_login"] = "login" in (out + " " + err).lower()
        st["error"] = err or None
    return st


class TailscaleMonitor:
    """Polls Tailscale in a thread and calls on_update(status)."""

    def __init__(self, on_update, refresh_ms=TS_REFRESH_MS):
        self.on_update, self.refresh_ms = on_update, refresh_ms
        self._stop = threading.Event()
        self._wake = threading.Event()
        threading.Thread(target=self._loop, daemon=True).start()

    def stop(self):
        self._stop.set()
        self._wake.set()

    def refresh_now(self):
        self._wake.set()

    def _loop(self):
        while not self._stop.is_set():
            try:
                st = tailscale_status()
            except Exception as e:
                st = {"installed": False, "connected": False, "error": f"unexpected: {e}"}
            self.on_update(st)
            self._wake.wait(self.refresh_ms / 1000)
            self._wake.clear()


# ----------------------------------------------------------------------------------------------------------------
# Agent messages -> statuses
# ----------------------------------------------------------------------------------------------------------------

PAT_SETUP_START = re.compile(r"MEDfl virtual environment not found|Creating MEDfl venv|Rebuilding MEDfl virtual environment|attempting clean environment rebuild|\[pip\] Executing", re.I)
PAT_SETUP_OK = re.compile(r"MEDfl (\S+) import verified successfully", re.I)
PAT_SETUP_FAIL = re.compile(r"CRITICAL: MEDfl|Rebuilt environment failed|Virtual environment rebuild failed|MEDfl version mismatch", re.I)
PAT_AGENT_START = re.compile(r"\[agent\] Starting MEDfl agent", re.I)
PAT_CONNECTED = re.compile(r"\[agent\] Connected to (\S+)", re.I)
PAT_CONN_ERR = re.compile(r"\[agent\] Connection error: (.*?)(?:, retrying in \d+s\.\.\.)?$", re.I)
PAT_HELLO = re.compile(r"\[agent\] HELLO sent id=(\S+)", re.I)
PAT_REFUSED = re.compile(r"\[agent\] The coordinator refused this agent: (.*?)(?:\. Retrying in \d+s\.\.\.)?$", re.I)
PAT_RUN_RX = re.compile(r"RUN_CLIENT received", re.I)
PAT_CLIENT_START = re.compile(r"RUN_CLIENT result status=started|\[agent\] Starting MEDfl client", re.I)
PAT_CLIENT_START_ERR = re.compile(r"RUN_CLIENT result status=error|\[agent\] Client startup failed: (.*)", re.I)
PAT_CLIENT_EXIT = re.compile(r"client process exited rc=(-?\d+)", re.I)


class StatusItem(ctk.CTkFrame):
    """A status row: colored dot, title and detail."""

    def __init__(self, master, title="Status", **kw):
        super().__init__(master, fg_color="transparent", **kw)
        self.grid_columnconfigure(1, weight=1)
        self.dot = ctk.CTkLabel(self, text="●", font=ctk.CTkFont(size=16, weight="bold"), text_color=COLOR_GRAY)
        self.dot.grid(row=0, column=0, padx=(0, 8), sticky="n")
        self.label = ctk.CTkLabel(self, text=title, font=ctk.CTkFont(size=13, weight="bold"), anchor="w")
        self.label.grid(row=0, column=1, sticky="w")
        self.detail = ctk.CTkLabel(self, text="", font=ctk.CTkFont(size=12), anchor="w", justify="left", wraplength=380)
        self.detail.grid(row=1, column=1, sticky="w")

    def set(self, color, title=None, detail=None):
        self.dot.configure(text_color=color)
        if title is not None:
            self.label.configure(text=title)
        if detail is not None:
            self.detail.configure(text=detail)


def make_log_box(master, font):
    box = ctk.CTkTextbox(master, activate_scrollbars=True, wrap="word", border_width=1, corner_radius=8)
    box.configure(font=font)
    box.tag_config("muted", foreground=COLOR_GRAY)
    box.tag_config("app", foreground=COLOR_BLUE)
    box.tag_config("error", foreground=COLOR_RED)
    return box


# ----------------------------------------------------------------------------------------------------------------
# App
# ----------------------------------------------------------------------------------------------------------------

class ClientApp(ctk.CTk):
    def __init__(self, site, autostart=True):
        super().__init__()
        self.site = site
        self.proc = None                  # the agent started by the app
        self.user_stopped = False         # Stop clicked: no automatic restart
        self.restart_job = None
        self.training_running = False
        self.closing = False
        self.events = queue.Queue()       # (kind, payload) from the threads

        self.title(f"{APP_TITLE} – {site.site_id}")
        self.geometry("980x760")
        self.minsize(820, 620)
        self.grid_columnconfigure(0, weight=1)
        self.grid_rowconfigure(3, weight=1)
        mono = ("Consolas", 12) if sys.platform == "win32" else (("Menlo", 12) if sys.platform == "darwin" else ("DejaVu Sans Mono", 11))

        # --- Header ---
        header = ctk.CTkFrame(self, fg_color="transparent")
        header.grid(row=0, column=0, sticky="ew", padx=20, pady=(14, 4))
        header.grid_columnconfigure(1, weight=1)
        self.logo_lbl = ctk.CTkLabel(header, text="")
        self.logo_lbl.grid(row=0, column=0, rowspan=2, padx=(0, 10))
        ctk.CTkLabel(header, text=f"{APP_TITLE} – {site.site_id}", font=ctk.CTkFont(size=22, weight="bold"), anchor="w").grid(row=0, column=1, sticky="w")
        ctk.CTkLabel(header, text=f"Site folder: {site.folder}    ·    Coordinator: {site.ctrl_url}", font=ctk.CTkFont(size=12),
                     text_color=COLOR_GRAY, anchor="w").grid(row=1, column=1, sticky="w")
        self._load_logo()

        # --- Statuses ---
        panel = ctk.CTkFrame(self, corner_radius=10)
        panel.grid(row=1, column=0, sticky="ew", padx=20, pady=6)
        panel.grid_columnconfigure((0, 1), weight=1, uniform="status")
        self.st_tailscale = StatusItem(panel, "Tailscale: checking…")
        self.st_tailscale.grid(row=0, column=0, sticky="ew", padx=12, pady=(10, 4))
        self.st_data = StatusItem(panel, "Data: checking…")
        self.st_data.grid(row=0, column=1, sticky="ew", padx=12, pady=(10, 4))
        self.st_agent = StatusItem(panel, "Agent: stopped")
        self.st_agent.grid(row=1, column=0, sticky="ew", padx=12, pady=4)
        self.st_setup = StatusItem(panel, "MEDfl: waiting for the agent")
        self.st_setup.grid(row=1, column=1, sticky="ew", padx=12, pady=4)
        self.st_connection = StatusItem(panel, "Coordinator connection: waiting…")
        self.st_connection.grid(row=2, column=0, sticky="ew", padx=12, pady=4)
        self.st_hello = StatusItem(panel, "Registration: pending")
        self.st_hello.grid(row=2, column=1, sticky="ew", padx=12, pady=4)
        self.st_training = StatusItem(panel, "Training: idle")
        self.st_training.grid(row=3, column=0, sticky="ew", padx=12, pady=4)
        self.st_finished = StatusItem(panel, "Last training: —")
        self.st_finished.grid(row=3, column=1, sticky="ew", padx=12, pady=4)
        self.train_bar = ctk.CTkProgressBar(panel, mode="determinate")
        self.train_bar.grid(row=4, column=0, columnspan=2, sticky="ew", padx=12, pady=(6, 12))
        self.train_bar.set(0)

        # --- Buttons ---
        btns = ctk.CTkFrame(self, fg_color="transparent")
        btns.grid(row=2, column=0, sticky="ew", padx=20, pady=(6, 8))
        self.start_btn = ctk.CTkButton(btns, text="▶ Start site", width=120, command=self.start_agent)
        self.start_btn.pack(side="left", padx=(0, 8))
        self.stop_btn = ctk.CTkButton(btns, text="■ Stop site", width=120, fg_color="#dc2626", hover_color="#991b1b",
                                      command=self.on_stop_clicked, state="disabled")
        self.stop_btn.pack(side="left", padx=(0, 8))
        ctk.CTkButton(btns, text="Open data folder", width=140, command=self.open_data_folder).pack(side="left", padx=(0, 8))
        ctk.CTkButton(btns, text="Refresh Tailscale", width=140, command=lambda: self.ts_monitor.refresh_now()).pack(side="left", padx=(0, 8))
        ctk.CTkButton(btns, text="Tailscale admin", width=130, command=lambda: webbrowser.open(TS_ADMIN_URL)).pack(side="left", padx=(0, 8))
        ctk.CTkButton(btns, text="Clear logs", width=100, fg_color="gray40", hover_color="gray30", command=self.clear_logs).pack(side="right")

        # --- Logs ---
        tabs = ctk.CTkTabview(self)
        tabs.grid(row=3, column=0, sticky="nsew", padx=20, pady=(0, 16))
        agent_tab = tabs.add("Agent")
        training_tab = tabs.add("Training (MEDfl client)")
        for tab in (agent_tab, training_tab):
            tab.grid_columnconfigure(0, weight=1)
            tab.grid_rowconfigure(0, weight=1)
        self.agent_box = make_log_box(agent_tab, mono)
        self.agent_box.grid(row=0, column=0, sticky="nsew")
        self.training_box = make_log_box(training_tab, mono)
        self.training_box.grid(row=0, column=0, sticky="nsew")
        self.boxes = {"agent": self.agent_box, "client": self.training_box}

        self.protocol("WM_DELETE_WINDOW", self.on_close)
        self.after(100, self.flush_events)

        if site.error:
            self.st_agent.set(COLOR_RED, "Agent: cannot start", site.error)
            self.start_btn.configure(state="disabled")
            self.app_log(f"[app] {site.error}. Start the app with --site <site folder>.", "error")
            self.ts_monitor = TailscaleMonitor(self._on_thread_ts)
            return

        self.app_log(f"[app] Site {site.site_id} · folder {site.folder}")
        self.tailers = [
            LogTailer(site.agent_log, "agent", self._on_thread_line),
            LogTailer(site.client_log, "client", self._on_thread_line),
        ]
        self.ts_monitor = TailscaleMonitor(self._on_thread_ts)
        self.after(200, self.refresh_data_status)
        if autostart:
            self.after(800, self.start_agent)

    # ------------------------------------------------------------------ threads -> UI
    def _on_thread_line(self, tag, line, live):
        self.events.put(("line", (tag, line, live)))

    def _on_thread_ts(self, status):
        self.events.put(("tailscale", status))

    def flush_events(self):
        handled = 0
        try:
            while handled < 500:
                kind, payload = self.events.get_nowait()
                handled += 1
                if kind == "line":
                    tag, line, live = payload
                    self._show_line(tag, line, live)
                    if live and tag == "agent":
                        self.update_status_from_line(line)
                elif kind == "stderr":
                    self._show_line("agent", payload, True, style="error")
                elif kind == "tailscale":
                    self.apply_ts_status(payload)
                elif kind == "agent_exit":
                    self.on_agent_exit(payload)
                elif kind == "stopped":
                    self.on_agent_stopped(payload)
        except queue.Empty:
            pass
        if not self.closing:
            self.after(100, self.flush_events)

    def _show_line(self, tag, line, live, style=None):
        box = self.boxes[tag]
        at_bottom = box.yview()[1] > 0.98
        box.insert(END, line + "\n", style or (None if live else "muted"))
        lines = int(box.index("end-1c").split(".")[0])
        if lines > MAX_LOG_LINES:
            box.delete("1.0", f"{lines - MAX_LOG_LINES}.0")
        if at_bottom:
            box.see(END)

    def app_log(self, text, style="app"):
        self._show_line("agent", text, True, style=style)

    def clear_logs(self):
        for box in self.boxes.values():
            box.delete("1.0", END)

    # ------------------------------------------------------------------ agent
    def start_agent(self):
        if self.site.error or (self.proc and self.proc.poll() is None):
            return
        if self.restart_job:
            self.after_cancel(self.restart_job)
            self.restart_job = None
        self.user_stopped = False

        # an agent of this site still running (old console task, crash of the app): it would connect twice
        others = site_agent_processes(self.site.agent_script, exclude={os.getpid()})
        if others:
            n = kill_tree(others)
            self.app_log(f"[app] Stopped an agent of this site that was already running ({n} process(es)).")

        env = os.environ.copy()
        env.pop("MEDFL_IN_VENV", None)   # let the agent move into its own environment as usual
        cmd = [console_python(), "-u", self.site.agent_script]
        try:
            self.proc = subprocess.Popen(
                cmd, cwd=self.site.folder, env=env,
                stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                creationflags=NO_WINDOW, start_new_session=(os.name != "nt"),
            )
        except Exception as e:
            self.st_agent.set(COLOR_RED, "Agent: cannot start", str(e))
            self.app_log(f"[app] Cannot start the agent: {e}", "error")
            return

        proc = self.proc
        threading.Thread(target=self._read_stderr, args=(proc,), daemon=True).start()
        threading.Thread(target=lambda: self.events.put(("agent_exit", (proc, proc.wait()))), daemon=True).start()

        self.app_log(f"[app] Agent started (PID {proc.pid}).")
        self.st_agent.set(COLOR_GREEN, "Agent: running", f"PID {proc.pid}")
        self.st_connection.set(COLOR_GRAY, "Coordinator connection: connecting…", "")
        self.st_hello.set(COLOR_GRAY, "Registration: pending", "")
        if not self.training_running:
            self.st_training.set(COLOR_GRAY, "Training: idle", "")
        self.start_btn.configure(state="disabled")
        self.stop_btn.configure(state="normal")

    def _read_stderr(self, proc):
        # Python errors of the agent (tracebacks); its messages are read from logs/agent.log
        try:
            for raw in proc.stderr:
                line = raw.decode("utf-8", "replace").rstrip()
                if line:
                    self.events.put(("stderr", line))
        except Exception:
            pass

    def on_stop_clicked(self):
        if self.training_running and not messagebox.askyesno(
                "Stop the site", "A training is running on this site. Stopping the site stops it too.\n\nStop anyway?"):
            return
        self.stop_agent()

    def stop_agent(self):
        """Stops the agent and all it started, in a thread (it can take a few seconds)."""
        self.user_stopped = True
        if self.restart_job:
            self.after_cancel(self.restart_job)
            self.restart_job = None
        self.stop_btn.configure(state="disabled")
        self.st_agent.set(COLOR_AMBER, "Agent: stopping…", "")
        proc = self.proc

        def work():
            roots = []
            if proc and proc.poll() is None:
                try:
                    roots.append(psutil.Process(proc.pid))
                except psutil.NoSuchProcess:
                    pass
            n = kill_tree(roots) if roots else 0
            # the copy of the agent in the site venv may outlive its parent: stop it too
            others = site_agent_processes(self.site.agent_script, exclude={os.getpid()})
            if others:
                n += kill_tree(others)
            self.events.put(("stopped", n))

        threading.Thread(target=work, daemon=True).start()

    def on_agent_stopped(self, count):
        self.app_log(f"[app] Site stopped ({count} process(es)).")
        self._set_stopped_status("Agent: stopped", "Click Start site to connect it again.")

    def on_agent_exit(self, payload):
        proc, rc = payload
        if proc is not self.proc:
            return
        if self.user_stopped or self.closing:
            return
        self.app_log(f"[app] The agent stopped unexpectedly (exit code {rc}). It restarts in {RESTART_DELAY_MS // 1000} s.", "error")
        self._set_stopped_status("Agent: stopped unexpectedly", f"Exit code {rc} · restarting in {RESTART_DELAY_MS // 1000} s (see the Agent log)", color=COLOR_RED)
        self.start_btn.configure(state="normal")
        self.restart_job = self.after(RESTART_DELAY_MS, self.start_agent)

    def _set_stopped_status(self, title, detail, color=COLOR_GRAY):
        self.st_agent.set(color, title, detail)
        self.st_connection.set(COLOR_GRAY, "Coordinator connection: —", "")
        self.st_hello.set(COLOR_GRAY, "Registration: —", "")
        if self.training_running:
            self.training_running = False
            self.train_bar.stop()
            self.train_bar.configure(mode="determinate")
            self.train_bar.set(0)
            self.st_training.set(COLOR_AMBER, "Training: stopped", "The site was stopped during the training.")
        self.start_btn.configure(state="normal")
        self.stop_btn.configure(state="disabled")

    # ------------------------------------------------------------------ statuses
    def update_status_from_line(self, line):
        if PAT_SETUP_FAIL.search(line):
            self.st_setup.set(COLOR_RED, "MEDfl: installation failed", "See the Agent log; the agent tries again when it restarts.")
            return
        m = PAT_SETUP_OK.search(line)
        if m:
            self.st_setup.set(COLOR_GREEN, "MEDfl: ready", f"Version {m.group(1)}")
            return
        if PAT_SETUP_START.search(line):
            self.st_setup.set(COLOR_AMBER, "MEDfl: installing…", "First start of the site: 10 to 20 minutes.")
            return
        if PAT_AGENT_START.search(line):
            self.st_connection.set(COLOR_GRAY, "Coordinator connection: connecting…", "")
            return
        m = PAT_CONNECTED.search(line)
        if m:
            self.st_connection.set(COLOR_GREEN, "Coordinator connection: connected", m.group(1))
            return
        m = PAT_CONN_ERR.search(line)
        if m:
            self.st_connection.set(COLOR_RED, "Coordinator connection: error, retrying in 10 s",
                                   f"{m.group(1)} · check that MEDomics is open on the coordinator and that Tailscale is connected")
            self.st_hello.set(COLOR_GRAY, "Registration: —", "")
            return
        m = PAT_HELLO.search(line)
        if m:
            self.st_hello.set(COLOR_GREEN, f"Registration: sent as {m.group(1)}", "The site appears in Check network on the coordinator.")
            return
        m = PAT_REFUSED.search(line)
        if m:
            self.st_hello.set(COLOR_RED, "Registration: refused by the coordinator", m.group(1))
            return
        if PAT_RUN_RX.search(line):
            self.st_training.set(COLOR_AMBER, "Training: requested", "The coordinator asked this site to train.")
            return
        if PAT_CLIENT_START.search(line):
            self.training_running = True
            self.st_training.set(COLOR_BLUE, "Training: running", "Follow it in the Training tab.")
            self.st_finished.set(COLOR_GRAY, "Last training: running…", "")
            self.train_bar.configure(mode="indeterminate")
            self.train_bar.start()
            return
        m = PAT_CLIENT_START_ERR.search(line)
        if m:
            self._training_done(False, "The MEDfl client could not start (see the Agent log).")
            return
        m = PAT_CLIENT_EXIT.search(line)
        if m:
            rc = int(m.group(1))
            self._training_done(rc == 0, "Finished" if rc == 0 else f"The MEDfl client stopped with exit code {rc} (see the Training tab).")

    def _training_done(self, ok, detail):
        self.training_running = False
        self.train_bar.stop()
        self.train_bar.configure(mode="determinate")
        self.train_bar.set(1 if ok else 0)
        when = time.strftime("%H:%M:%S")
        if ok:
            self.st_training.set(COLOR_GREEN, "Training: idle", "Waiting for the next request.")
            self.st_finished.set(COLOR_GREEN, f"Last training: success ({when})", detail)
        else:
            self.st_training.set(COLOR_RED, "Training: failed", detail)
            self.st_finished.set(COLOR_RED, f"Last training: failed ({when})", "")

    def apply_ts_status(self, st):
        if not st.get("installed"):
            self.st_tailscale.set(COLOR_RED, "Tailscale: not installed", "Install Tailscale and join the study network.")
        elif st.get("needs_login"):
            self.st_tailscale.set(COLOR_AMBER, "Tailscale: needs login", "Sign in to the study network (Tailscale icon in the taskbar).")
        elif st.get("connected"):
            parts = []
            if st.get("device"):
                parts.append(f"Machine: {st['device']}")
            if st.get("ips"):
                parts.append(", ".join(st["ips"][:1]))
            if isinstance(st.get("peers"), int):
                parts.append(f"{st['peers']} peers")
            self.st_tailscale.set(COLOR_GREEN, "Tailscale: connected", " · ".join(parts))
        else:
            self.st_tailscale.set(COLOR_AMBER, "Tailscale: disconnected", st.get("error") or "Connect Tailscale to the study network.")

    def refresh_data_status(self):
        dataset = os.path.join(self.site.data_dir, "dataset.csv")
        holdout = os.path.join(self.site.data_dir, "holdout.csv")
        has_data, has_holdout = os.path.exists(dataset), os.path.exists(holdout)
        if not has_data:
            self.st_data.set(COLOR_RED, "Data: dataset.csv missing", f"Put the training file in {self.site.data_dir}")
        elif not has_holdout:
            self.st_data.set(COLOR_AMBER, "Data: dataset.csv ✓ · holdout.csv missing", "holdout.csv is only needed for the holdout test.")
        else:
            self.st_data.set(COLOR_GREEN, "Data: dataset.csv ✓ · holdout.csv ✓", self.site.data_dir)
        if not self.closing:
            self.after(DATA_REFRESH_MS, self.refresh_data_status)

    # ------------------------------------------------------------------ misc
    def open_data_folder(self):
        os.makedirs(self.site.data_dir, exist_ok=True)
        try:
            if os.name == "nt":
                os.startfile(self.site.data_dir)  # noqa: S606 (Windows only)
            elif sys.platform == "darwin":
                subprocess.Popen(["open", self.site.data_dir])
            else:
                subprocess.Popen(["xdg-open", self.site.data_dir])
        except Exception as e:
            messagebox.showerror("Data folder", f"Cannot open {self.site.data_dir}: {e}")

    def _load_logo(self):
        if not (PIL_OK and os.path.exists(LOGO_PATH)):
            return
        try:
            img = Image.open(LOGO_PATH).convert("RGBA")
            self._logo_img = ctk.CTkImage(light_image=img, dark_image=img, size=LOGO_SIZE)
            self.logo_lbl.configure(image=self._logo_img)
        except Exception:
            pass

    def on_close(self):
        running = self.proc is not None and self.proc.poll() is None
        if running and not messagebox.askyesno(
                "Close MEDfl client",
                f"Closing this window stops the site {self.site.site_id}: it leaves the study until it is started again.\n\nClose?"):
            return
        self.closing = True
        self.user_stopped = True
        if self.restart_job:
            self.after_cancel(self.restart_job)
        try:
            roots = [psutil.Process(self.proc.pid)] if running else []
        except psutil.NoSuchProcess:
            roots = []
        if roots:
            kill_tree(roots)
        if not self.site.error:
            others = site_agent_processes(self.site.agent_script, exclude={os.getpid()})
            if others:
                kill_tree(others)
        for t in getattr(self, "tailers", []):
            t.stop()
        self.ts_monitor.stop()
        release_lock(self.site)
        self.destroy()


def main():
    parser = argparse.ArgumentParser(description="MEDfl client app: runs and shows the MEDfl agent of one site.")
    parser.add_argument("--site", default=default_site_dir(), help="folder of the site (holds medfl_agent.py and medfl_agent.json)")
    parser.add_argument("--no-autostart", action="store_true", help="do not start the agent when the app opens")
    args = parser.parse_args()

    site = Site(args.site)
    if not site.error:
        other = acquire_lock(site)
        if other:
            root = tk.Tk()
            root.withdraw()
            messagebox.showinfo(APP_TITLE, f"The MEDfl client of the site {site.site_id} is already open (PID {other}).")
            return
    app = ClientApp(site, autostart=not args.no_autostart)
    app.mainloop()


if __name__ == "__main__":
    main()
