#!/bin/bash
# Install MongoDB Community Edition on MacOS
# https://docs.mongodb.com/manual/tutorial/install-mongodb-on-os-x/
# Create a log file
LOG_FILE=/tmp/medomics_preinstall.log

# The installer runs this script as root: install into the home folder of the logged-in user,
# not root's (~ may be /var/root), and give that user ownership at the end so the app can update it.
# Homebrew and the Xcode Command Line Tools are not needed: MongoDB and Python are downloaded as archives.
CONSOLE_USER=$(stat -f%Su /dev/console)
if [ -z "$CONSOLE_USER" ] || [ "$CONSOLE_USER" = "root" ]; then
    CONSOLE_USER=${USER:-root}
fi
USER_HOME=$(dscl . -read "/Users/$CONSOLE_USER" NFSHomeDirectory 2>/dev/null | awk '{print $2}')
if [ -z "$USER_HOME" ]; then
    USER_HOME=$HOME
fi
echo "Installing for user $CONSOLE_USER (home: $USER_HOME)" >>$LOG_FILE

MEDOMICS_DIR="$USER_HOME/.medfl-app" # MEDfl standalone: own folder (was ~/.medomics)
echo "Creating directory $MEDOMICS_DIR" >>$LOG_FILE
if [ ! -d "$MEDOMICS_DIR" ]; then
    mkdir -p "$MEDOMICS_DIR"
    echo "Directory $MEDOMICS_DIR created" >>$LOG_FILE
fi

# Downloads go to a temporary folder (the installer's working directory may not be writable)
DOWNLOAD_DIR=$(mktemp -d)

# installing mongodb without homebrew
# https://fastdl.mongodb.org/osx/mongodb-macos-arm64-7.0.15.tgz
# https://fastdl.mongodb.org/osx/mongodb-macos-x86_64-7.0.15.tgz

if [ "$(uname -m)" == "arm64" ]; then
    echo "Downloading MongoDB for arm64" >>$LOG_FILE
    MONGODB_URL=https://fastdl.mongodb.org/osx/mongodb-macos-arm64-7.0.15.tgz
    MONGODB_FILE=mongodb-macos-arm64-7.0.15.tgz
else
    echo "Downloading MongoDB for x86_64" >>$LOG_FILE
    MONGODB_URL=https://fastdl.mongodb.org/osx/mongodb-macos-x86_64-7.0.15.tgz
    MONGODB_FILE=mongodb-macos-x86_64-7.0.15.tgz
fi

if [ -x "$MEDOMICS_DIR/mongodb/bin/mongod" ]; then
    echo "MongoDB already installed in $MEDOMICS_DIR/mongodb" >>$LOG_FILE
else
    curl -fsSL -o "$DOWNLOAD_DIR/$MONGODB_FILE" "$MONGODB_URL" >>$LOG_FILE 2>&1
    echo "MongoDB downloaded" >>$LOG_FILE
    rm -rf "$MEDOMICS_DIR/mongodb" "$MEDOMICS_DIR"/mongodb-macos-*
    tar -xzf "$DOWNLOAD_DIR/$MONGODB_FILE" -C "$MEDOMICS_DIR" >>$LOG_FILE 2>&1
    mv "$MEDOMICS_DIR"/mongodb-macos-* "$MEDOMICS_DIR/mongodb" >>$LOG_FILE 2>&1
    echo "MongoDB installed in $MEDOMICS_DIR" >>$LOG_FILE
fi

# echo "Checking if MongoDB is installed..." >>$LOG_FILE
# test $(which mongod) >>$LOG_FILE
# # Check if MongoDB is installed
# if test $(which mongod); then
#     echo "MongoDB is already installed" >>$LOG_FILE
# else
#     echo "Installing MongoDB..." >>$LOG_FILE
#     # Tap the MongoDB Homebrew Tap
#     brew tap mongodb/brew
#     brew install mongodb-community@7.0
#     echo "MongoDB installed" >>$LOG_FILE
# fi

if [ "$(uname -m)" == "arm64" ]; then
    echo "Downloading Python for arm64" >>$LOG_FILE
    PYTHON_URL=https://github.com/indygreg/python-build-standalone/releases/download/20240224/cpython-3.9.18+20240224-aarch64-apple-darwin-install_only.tar.gz
    PYTHON_FILE=cpython-3.9.18+20240224-aarch64-apple-darwin-install_only.tar.gz
else
    echo "Downloading Python for x86_64" >>$LOG_FILE
    PYTHON_URL=https://github.com/indygreg/python-build-standalone/releases/download/20240224/cpython-3.9.18+20240224-x86_64-apple-darwin-install_only.tar.gz
    PYTHON_FILE=cpython-3.9.18+20240224-x86_64-apple-darwin-install_only.tar.gz
fi

if [ -x "$MEDOMICS_DIR/python/bin/python3" ]; then
    echo "Python already installed in $MEDOMICS_DIR/python" >>$LOG_FILE
else
    curl -fsSL -o "$DOWNLOAD_DIR/$PYTHON_FILE" "$PYTHON_URL" >>$LOG_FILE 2>&1
    echo "Python downloaded" >>$LOG_FILE
    tar -xzf "$DOWNLOAD_DIR/$PYTHON_FILE" -C "$MEDOMICS_DIR" >>$LOG_FILE 2>&1
    echo "Python installed in $MEDOMICS_DIR" >>$LOG_FILE
fi
rm -rf "$DOWNLOAD_DIR"

# Upgrade pip
echo "Upgrading pip" >>$LOG_FILE
if [ -f "$MEDOMICS_DIR/python/bin/pip3" ]; then
    "$MEDOMICS_DIR/python/bin/pip3" install --upgrade pip >>$LOG_FILE 2>&1
fi

# Give the folder back to the user (this script runs as root)
chown -R "$CONSOLE_USER":staff "$MEDOMICS_DIR" >>$LOG_FILE 2>&1

echo "Preinstall script completed" >>$LOG_FILE

exit 0
