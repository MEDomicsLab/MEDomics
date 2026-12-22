#!/bin/bash
# Install MongoDB Community Edition on MacOS
# https://docs.mongodb.com/manual/tutorial/install-mongodb-on-os-x/
# Create a log file
LOG_FILE=/tmp/medomics_postinstall.log

# Default MEDfl configuration directory
# The installer runs this script as root: use the home folder of the logged-in user (same as preinstall.sh)
CONSOLE_USER=$(stat -f%Su /dev/console)
if [ -z "$CONSOLE_USER" ] || [ "$CONSOLE_USER" = "root" ]; then
    CONSOLE_USER=${USER:-root}
fi
USER_HOME=$(dscl . -read "/Users/$CONSOLE_USER" NFSHomeDirectory 2>/dev/null | awk '{print $2}')
if [ -z "$USER_HOME" ]; then
    USER_HOME=$HOME
fi
MEDOMICS_DIR="$USER_HOME/.medfl-app" # MEDfl standalone: own folder (was ~/.medomics)

# Name of the requirements file
REQUIREMENTS_FILE=medfl_requirements.txt # MEDfl standalone (was merged_requirements.txt)

# Function to locate the MEDfl installation path
find_medomics_path() {
    if [ -d "/Applications/MEDfl.app" ]; then
        echo "/Applications/MEDfl.app"
    elif [ -d "$USER_HOME/Applications/MEDfl.app" ]; then
        echo "$HOME/Applications/MEDfl.app"
    else
        echo ""
    fi
}

# Locate MEDfl installation path
MEDOMICS_PATH=$(find_medomics_path)

if [ -z "$MEDOMICS_PATH" ]; then
    echo "MEDfl installation not found." >>$LOG_FILE
    echo "Postinstall script failed: MEDfl not installed." >>$LOG_FILE
    # exit 1
    # Debugging purposes : Get all the paths in Applications directory
    echo "Debug: Listing all applications in /Applications" >>$LOG_FILE
    ls -l /Applications >>$LOG_FILE
    # Getting the requirements file from the git repository : https://raw.githubusercontent.com/MEDomics-UdeS/MEDomicsLab/refs/heads/medfl_standalone/pythonEnv/medfl_requirements.txt
    echo "Debug: Downloading requirements file from GitHub" >>$LOG_FILE
    curl -fsSL https://raw.githubusercontent.com/MEDomics-UdeS/MEDomicsLab/refs/heads/medfl_standalone/pythonEnv/medfl_requirements.txt -o "$USER_HOME/Downloads/$REQUIREMENTS_FILE" >>$LOG_FILE 2>&1
    echo "Debug: Requirements file downloaded to $USER_HOME/Downloads/$REQUIREMENTS_FILE" >>$LOG_FILE
    REQUIREMENTS_FULL_PATH="$USER_HOME/Downloads/$REQUIREMENTS_FILE"
else
    # Construct the full requirements path
    REQUIREMENTS_FULL_PATH="$MEDOMICS_PATH/Contents/Resources/pythonEnv/$REQUIREMENTS_FILE"

fi

echo "Checking if $REQUIREMENTS_FULL_PATH exists" >>$LOG_FILE
if [ -f "$REQUIREMENTS_FULL_PATH" ]; then
    echo "Found requirements file at $REQUIREMENTS_FULL_PATH" >>$LOG_FILE

    # Check if pip3 exists in the specified directory
    if [ -f "$MEDOMICS_DIR/python/bin/pip3" ]; then
        echo "Installing requirements from $REQUIREMENTS_FULL_PATH" >>$LOG_FILE
        "$MEDOMICS_DIR/python/bin/pip3" install -r "$REQUIREMENTS_FULL_PATH" >>$LOG_FILE 2>&1
        if [ $? -eq 0 ]; then
            echo "Requirements installed successfully." >>$LOG_FILE
        else
            echo "Failed to install requirements." >>$LOG_FILE
        fi
    else
        echo "pip3 not found in $MEDOMICS_DIR/python/bin" >>$LOG_FILE
    fi
else
    echo "Requirements file $REQUIREMENTS_FULL_PATH not found." >>$LOG_FILE
fi

# Give the folder back to the user (this script runs as root)
chown -R "$CONSOLE_USER":staff "$MEDOMICS_DIR" >>$LOG_FILE 2>&1

echo "Postinstall script completed" >>$LOG_FILE

exit 0
