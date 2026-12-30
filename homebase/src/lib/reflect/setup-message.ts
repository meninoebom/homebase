// The message that installs the homebase-context skill. It carries the skill's
// full text, so the person can read exactly what they are installing and the
// agent has nothing to download.

import CONTEXT_SKILL from "../../../../skill/homebase-context/SKILL.md?raw";

export { CONTEXT_SKILL };

export function buildSetupMessage(folderName: string | null): string {
  const folder = folderName ? `My Homebase folder is named "${folderName}". ` : "";
  return `Please install the skill below so you can use my Homebase as context.

1. If you can't read files on my computer or don't support skills, stop and tell me.
2. ${folder}Ask me for the folder's full path and wait for my answer.
3. Save the skill in your personal skills folder as homebase-context/SKILL.md, word for word except for my path on its "Folder" line. If an older copy is there, replace it.
4. Check that my folder is there by listing file names only. Don't open any of the files.
5. Tell me when it's ready and whether I need to start a new session first. Give me one question to try.

The skill is everything below this line.

${CONTEXT_SKILL}`;
}
