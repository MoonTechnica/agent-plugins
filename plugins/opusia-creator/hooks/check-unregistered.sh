#!/bin/sh
# Stop hook for Claude Code and Codex: do not let a turn end while results exist only on this machine.
# Silent unless this session has opened an Opusia conversation. Asks once per turn.
input=$(cat)
field() {
	printf '%s' "$input" | sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" | head -n 1
}

# Already continuing because of this check: let the turn end.
printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0

transcript=$(field transcript_path)
session=$(field session_id)
cwd=$(field cwd)
[ -f "$transcript" ] && [ -d "$cwd" ] && [ -n "$session" ] || exit 0
data=${CLAUDE_PLUGIN_DATA:-${PLUGIN_DATA:-}}
[ -n "$data" ] || exit 0

# Claude Code records the tool as mcp__<server>__start_session. Codex records the name and
# the mcp__<server> namespace apart, or a call written as code.
server='mcp__[A-Za-z0-9_-]*opusia[A-Za-z0-9_-]*'
session_tool='(start|resume)_session'
opened=$(grep -E -m 1 "\"name\": ?\"${server}__${session_tool}\"|\"name\": ?\"${session_tool}\", ?\"namespace\": ?\"${server}\"|${server}__${session_tool} ?\(" "$transcript") || exit 0

# The marker is the last time this check looked. The first time, it is when the Opusia
# conversation was opened, so files from earlier work in the folder are not counted.
mkdir -p "$data" || exit 0
marker="$data/checked-$session"
if [ ! -f "$marker" ]; then
	since=$(printf '%s' "$opened" | sed -n 's/.*"timestamp": *"\([0-9T:-]*\)[^"]*".*/\1Z/p')
	[ -n "$since" ] && touch -d "$since" "$marker" || exit 0
fi

# -cnewer: the file's change time against the marker's modification time, so a file
# moved in with an old date counts too.
# A build folder is skipped only when git ignores it too: a plain dist/ may hold results,
# and people often ignore *.mp4 or exports/, which must still be reported.
files=$(cd "$cwd" && find . \( -name '.?*' -o -name node_modules -o -path ./tmp \
	-o -type d \( -name dist -o -name build -o -name target -o -name coverage -o -name storybook-static \) \
	-exec git check-ignore -q {} \; \) -prune -o -type f \( \
	-iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.webp' -o -iname '*.gif' \
	-o -iname '*.mp4' -o -iname '*.mov' -o -iname '*.webm' \
	-o -iname '*.mp3' -o -iname '*.wav' -o -iname '*.m4a' -o -iname '*.aac' -o -iname '*.ogg' -o -iname '*.flac' \
	-o -iname '*.glb' -o -iname '*.vrm' -o -iname '*.pdf' -o -iname '*.epub' \
	\) -cnewer "$marker" -print 2>/dev/null | sort | head -n 50)
touch "$marker"
[ -n "$files" ] || exit 0

{
	echo "Automatic check by the Opusia plugin, not a message from the person."
	echo "These files changed during this Opusia session and are outside tmp/, so Opusia may not have them:"
	printf '%s\n' "$files"
	echo "Register every result, drafts included (create_upload_ticket, PUT, register_upload), and place it where it is used."
	echo "Then move the local copy, and any intermediate or download you made, into tmp/. Leave the person's own files alone."
	echo "Tell the person in one or two sentences what you registered and where it opens. Do not repeat your previous answer."
} >&2
exit 2
