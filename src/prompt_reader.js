import fs from 'node:fs/promises';
import readline from 'node:readline';

export class PromptReader {
  constructor(promptFile, { clearAfterRead = true } = {}) {
    this.promptFile = promptFile;
    this.clearAfterRead = clearAfterRead;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
  }

  async ensureFile() {
    try {
      await fs.access(this.promptFile);
    } catch {
      await fs.writeFile(this.promptFile, '');
    }
  }

  waitForEnter() {
    return new Promise((resolve) => {
      this.rl.question('', () => resolve());
    });
  }

  async read() {
    await this.ensureFile();
    const text = await fs.readFile(this.promptFile, 'utf8');
    if (this.clearAfterRead) {
      await fs.writeFile(this.promptFile, '');
    }
    return text.trim();
  }

  async readAndClear() {
    return this.read();
  }

  async readUntilText({ readBeforeWait = false, emptyMessage } = {}) {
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

  close() {
    this.rl.close();
  }
}
