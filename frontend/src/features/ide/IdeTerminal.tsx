import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { getWebContainer } from "./web-container";

export function IdeTerminal() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const terminal = new Terminal({
      cursorBlink: true,
      fontFamily: "'Fira Code Variable', monospace",
      fontSize: 13,
      theme: { background: "#0c1219" },
    });

    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.open(el);
    fitAddon.fit();

    const resizeObserver = new ResizeObserver(() => fitAddon.fit());
    resizeObserver.observe(el);

    // Next: spawn WebContainer `jsh` shell here and pipe output/input to `terminal`
    const spawnShell = async () => {
      const webContainer = await getWebContainer();
      const shell = await webContainer.spawn("jsh", {
        terminal: {
          cols: terminal.cols,
          rows: terminal.rows,
        },
      });
      shell.output.pipeTo(
        new WritableStream({ write: (data) => terminal.write(data) }),
      );
      const input = shell.input.getWriter();
      terminal.onData((data) => input.write(data));
    };

    spawnShell();

    return () => {
      resizeObserver.disconnect();
      terminal.dispose();
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}
