import fs from 'node:fs/promises';
import readline from 'node:readline';

type PromptReaderOptions = {
  clearAfterRead?: boolean;
};

type ReadUntilTextOptions = {
  readBeforeWait?: boolean;
  emptyMessage?: string;
};

export class PromptReader {
  private promptFile: string;
  private clearAfterRead: boolean;
  private rl: readline.Interface;

  constructor(promptFile: string, { clearAfterRead = true }: PromptReaderOptions = {}) {
    this.promptFile = promptFile;
    this.clearAfterRead = clearAfterRead;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
  }

  async ensureFile(): Promise<void> {
    try {
      await fs.access(this.promptFile);
    } catch {
      await fs.writeFile(this.promptFile, '');
    }
  }

  waitForEnter(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.rl.question('', () => resolve());
    });
  }

  async read(): Promise<string> {
    await this.ensureFile();
    const text = await fs.readFile(this.promptFile, 'utf8');
    if (this.clearAfterRead) {
      await fs.writeFile(this.promptFile, '');
    }
    return text.trim();
  }

  async readAndClear(): Promise<string> {
    return this.read();
  }

  async readUntilText({
    readBeforeWait = false,
    emptyMessage,
  }: ReadUntilTextOptions = {}): Promise<string> {
    if (readBeforeWait) {
      const text = await this.read();
      if (text) return text;
      if (emptyMessage) process.stdout.write(emptyMessage);
    }

    while (true) {
      await this.waitForEnter();
      const text = await this.read();
      if (text) return text;
      if (emptyMessage) process.stdout.write(emptyMessage);
    }
  }

  close(): void {
    this.rl.close();
  }
}
