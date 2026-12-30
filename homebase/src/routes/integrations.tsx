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
      intro="Everything you write here is plain markdown in your own folder, which is the easiest format to hand to an AI. Point a tool you already have at it and ask."
    >
      <div className="room__columns">
        <Section heading="Let your AI know what matters to you">
          <p>
            Some questions have a better answer when the AI knows who's asking. When you want help
            planning your month or making a hard choice, for example, it can start from your values,
            your goals, and what you've set out to do this year, month and week. Your daily entries
            stay closed unless you ask.
          </p>
          <p>
            If your assistant can work with files on your computer, like{" "}
            <strong>Claude Code</strong>, paste it this message. It will ask where your folder is
            and set itself up.
          </p>
          <CopyButton label="Copy setup message" getText={getSetupMessage} />
          <button type="button" onClick={downloadSkill} className="room__reset">
            Download the skill file instead
          </button>
          <p>
            If you use a chat website, copy the same writing as text and paste it into the chat.
          </p>
          <CopyButton
            label="Copy my current context"
            getText={getContext}
            emptyMessage="There's nothing to copy yet. Write your values or goals first."
          />
          <p>
            Keeping daily entries closed is an instruction to the assistant, not a lock. If it runs
            online, whatever it reads goes to the company that runs it.
          </p>
        </Section>

        <div className="stack">
          <Section heading="Reflect with an AI that can read your folder">
            <p>
              Some assistants can read a local folder directly. In <strong>Claude Desktop</strong>,
              add the filesystem connector and point it at your Homebase folder. In{" "}
              <strong>Claude Code</strong>, just open the folder in your terminal. Then paste the
              primer below so it understands your files, and ask:
            </p>
            <ul className="questions">
              <li>Read my last 30 days and name a theme I haven't named myself.</li>
              <li>Hold my recent days up against my values. Where am I drifting?</li>
              <li>I feel stuck. Read the last two weeks and tell me what I sound like.</li>
            </ul>
            <CopyButton label="Copy AI primer" getText={() => AI_PRIMER} />
            <p>
              Tip: you can also save this primer as a file in your folder so any agent picks it up
              automatically. Edit it to sound like the kind of reflection you actually want.
            </p>
          </Section>

          <Section heading="Or paste a recent digest">
            <p>
              For tools that take pasted text instead of folder access (claude.ai, ChatGPT), copy a
              digest of your last 30 days of entries plus your strategy files as one markdown block,
              then paste it into a new chat. It's assembled here in your browser and only goes to
              your clipboard.
            </p>
            <CopyButton label="Copy last 30 days" getText={getDigest} />
          </Section>
        </div>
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
