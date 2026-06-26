import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

const SEND_SCRIPT = `on run {recipientId, messageText}
  tell application "Messages"
    set targetService to 1st service whose service type = iMessage
    set targetBuddy to participant recipientId of targetService
    send messageText to targetBuddy
  end tell
end run`;

export async function sendViaAppleScript(recipient: string, body: string): Promise<void> {
  await run("osascript", ["-e", SEND_SCRIPT, recipient, body], { timeout: 20_000 });
}
