import pandas as pd
from sklearn.model_selection import train_test_split

# Reproducibility seed
SEED = 54288

# Patient ID to extract
PATIENT_ID = 16

# Columns removed from the client train/holdout files
DROP_COLUMNS = ["patient_id", "visit_id", "CSO"]

# Change this to your dataset path before running the script
path = "dataset.csv"

# 1) Load data
df = pd.read_csv(path)

# 2) Build homr_any_visit: exactly one visit selected randomly per patient
homr_any_visit = (
    df.groupby("patient_id", group_keys=False)
    .sample(n=1, random_state=SEED)
    .reset_index(drop=True)
)

# 3) Extract the selected patient from homr_any_visit
patient_df = homr_any_visit[homr_any_visit["patient_id"] == PATIENT_ID]
patient_df.to_csv(f"patient_{PATIENT_ID}.csv", index=False)

# 4) Remove this patient from homr_any_visit
homr_any_visit = homr_any_visit[homr_any_visit["patient_id"] != PATIENT_ID]

# 5) Save final homr_any_visit dataset
homr_any_visit.to_csv("homr_any_visit.csv", index=False)

# 5bis) Extract 1/10 of the final dataset
homr_any_visit_10pct = homr_any_visit.sample(frac=0.1, random_state=SEED)
homr_any_visit_10pct.to_csv("homr_any_visit_10pct.csv", index=False)

# 5ter) Split the 10% subset into 2 clients (55% / 45%), with shuffling
client_1, client_2 = train_test_split(
    homr_any_visit_10pct, train_size=0.55, shuffle=True, random_state=SEED
)

# 5quater) For each client, hold out 20% of its learning set, with shuffling
clients = {}
for name, client_df in [("client_1", client_1), ("client_2", client_2)]:
    train_df, holdout_df = train_test_split(
        client_df, test_size=0.20, shuffle=True, random_state=SEED
    )
    # Remove identifier columns and CSO from the client files
    train_df = train_df.drop(columns=DROP_COLUMNS)
    holdout_df = holdout_df.drop(columns=DROP_COLUMNS)
    train_df.to_csv(f"{name}_train.csv", index=False)
    holdout_df.to_csv(f"{name}_holdout.csv", index=False)
    clients[name] = (train_df, holdout_df)

# 6) Log summary
print(

    f"homr_any_visit.csv saved with "
    f"{homr_any_visit['patient_id'].nunique()} unique patients "
    f"(rows={len(homr_any_visit)}), seed={SEED}\n"
    f"Patient {PATIENT_ID} extracted to patient_{PATIENT_ID}.csv\n"
    f"10% subset saved to homr_any_visit_10pct.csv "
    f"(rows={len(homr_any_visit_10pct)})"
)
for name, (train_df, holdout_df) in clients.items():
    print(
        f"{name}: train={len(train_df)} rows -> {name}_train.csv, "
        f"holdout={len(holdout_df)} rows -> {name}_holdout.csv"
    )