// /integrations: "Use with AI". Everything here ends at the clipboard or a
// download, and the person decides where it goes from there. Two uses:
//   1. Context: an assistant reads your values, goals and current plans before
//      helping with something else.
//   2. Reflection: an assistant reads your entries and talks about them.
// Each has one route for tools that can read the folder and one for chat sites.

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { rememberAiNote } from "../components/AiNote";
import { Room } from "../components/Room";
import { savedHomebaseFolderName } from "../lib/fs";
import { gatherContext } from "../lib/reflect/context";
import { gatherDigest } from "../lib/reflect/digest";
import { AI_PRIMER } from "../lib/reflect/primer";
import { buildSetupMessage, CONTEXT_SKILL } from "../lib/reflect/setup-message";

export const Route = createFileRoute("/integrations")({
  component: IntegrationsPage,
});

const COPIED_RESET_MS = 2000;

function IntegrationsPage() {
  const navigate = useNavigate();
  useEffect(rememberAiNote, []);

  return (
    <IntegrationsContent
      onBack={() => navigate({ to: "/" })}
      getSetupMessage={async () => buildSetupMessage(await savedHomebaseFolderName())}
      getContext={gatherContext}
      getDigest={gatherDigest}
    />
  );
}

interface IntegrationsContentProps {
  onBack: () => void;
  getSetupMessage: () => Promise<string>;
  getContext: () => Promise<string | null>;
  getDigest: () => Promise<string>;
}

export function IntegrationsContent({
  onBack,
  getSetupMessage,
  getContext,
  getDigest,
}: IntegrationsContentProps) {
  return (
    <Room
      title="Use your Homebase with AI"
      onHome={onBack}
      intro="Everything you write here is plain markdown in your own folder. Nothing goes to an AI until you hand it over."
    >
      <div className="room__columns">
        <Section heading="Let your AI know what matters to you">
          <p>
            When you ask for help planning your month or making a hard choice, your AI can start
            from your values, your goals, and what you've set out to do this year, month and week.
            Your daily entries stay closed unless you ask.
          </p>
          <Way heading="If it can work with files on your computer">
            <p>
              Paste this message into an assistant like Claude Code. It will ask where your folder
              is and set itself up.
            </p>
            <div className="way__do">
              <CopyButton label="Copy setup message" getText={getSetupMessage} />
              <button type="button" onClick={downloadSkill} className="room__reset">
                Download the skill file instead
              </button>
            </div>
          </Way>
          <Way heading="If you use a chat website">
            <p>Copy the same writing as text and paste it into the chat.</p>
            <div className="way__do">
              <CopyButton
                label="Copy my current context"
                getText={getContext}
                emptyMessage="There's nothing to copy yet. Write your values or goals first."
              />
            </div>
          </Way>
          <p className="quiet">
            Keeping daily entries closed is an instruction to the assistant, not a lock. If it runs
            online, whatever it reads goes to the company that runs it.
          </p>
        </Section>

        <Section heading="Reflect on what you've written">
          <p>Your AI can also read your daily entries and talk them over with you. Try asking:</p>
          <ul className="questions">
            <li>Read my last 30 days and name a theme I haven't named myself.</li>
            <li>Hold my recent days up against my values. Where am I drifting?</li>
            <li>I feel stuck. Read the last two weeks and tell me what I sound like.</li>
          </ul>
          <Way heading="If it can read your folder">
            <p>
              In Claude Desktop, add the filesystem connector and point it at your Homebase folder.
              In Claude Code, open the folder in your terminal. Then paste this primer, which
              explains your files.
            </p>
            <div className="way__do">
              <CopyButton label="Copy AI primer" getText={() => AI_PRIMER} />
            </div>
            <p className="quiet">
              You can also save the primer as a file in your folder, and edit it to sound like the
              kind of reflection you want.
            </p>
          </Way>
          <Way heading="If you use a chat website">
            <p>
              Copy your last 30 days of entries, along with your values, goals and plans, and paste
              them into a new chat. It's assembled here in your browser and only goes to your
              clipboard.
            </p>
            <div className="way__do">
              <CopyButton label="Copy last 30 days" getText={getDigest} />
            </div>
          </Way>
        </Section>
      </div>
      <p className="room__foot">
        Homebase has no server and no account. Nothing leaves your machine until you choose to share
        it, and where it goes from there is up to you.
      </p>
    </Room>
  );
}

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2>{heading}</h2>
      {children}
    </section>
  );
}

function Way({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <div className="way">
      <h3>{heading}</h3>
      {children}
    </div>
  );
}

function downloadSkill() {
  const url = URL.createObjectURL(new Blob([CONTEXT_SKILL], { type: "text/markdown" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "SKILL.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

type CopyStatus = "idle" | "gathering" | "copied" | "empty" | "unreadable" | "clipboard-blocked";

function CopyButton({
  label,
  getText,
  emptyMessage,
}: {
  label: string;
  getText: () => string | null | Promise<string | null>;
  emptyMessage?: string;
}) {
  const [status, setStatus] = useState<CopyStatus>("idle");

  const copy = async () => {
    setStatus("gathering");
    let text: string | null;
    try {
      text = await getText();
    } catch {
      setStatus("unreadable");
      return;
    }
    if (text === null) {
      setStatus("empty");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setStatus("clipboard-blocked");
      return;
    }
    setStatus("copied");
    setTimeout(() => setStatus((now) => (now === "copied" ? "idle" : now)), COPIED_RESET_MS);
  };

  const problem = {
    empty: emptyMessage,
    unreadable: "Couldn't read your folder just now. Try again in a moment.",
    "clipboard-blocked": "Couldn't reach your clipboard. Check that your browser allows copying.",
    idle: undefined,
    gathering: undefined,
    copied: undefined,
  }[status];

  return (
    <>
      <button type="button" onClick={copy} disabled={status === "gathering"} className="action">
        {status === "copied" ? "Copied ✓" : status === "gathering" ? "Gathering…" : label}
      </button>
      {problem && (
        <p role="alert" className="problem">
          {problem}
        </p>
      )}
    </>
  );
}
