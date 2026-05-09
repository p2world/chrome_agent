import type { Page } from 'puppeteer-core';

export type JsonObject = object;

export type ToolResult = {
  ok: boolean;
  [key: string]: unknown;
};

export type ToolDefinition = {
  type: 'function';
  name: string;
  description: string;
  strict: boolean;
  parameters: JsonObject;
};

export type ToolExecute<TArgs extends JsonObject = JsonObject> = (
  page: Page,
  args: TArgs,
) => Promise<ToolResult>;

export type ToolModule<TArgs extends JsonObject = JsonObject> = {
  definition: ToolDefinition;
  execute?: ToolExecute<TArgs>;
};

export type WaitType = 'time' | 'selector' | 'text';

export type RoundResult = {
  summary: string;
  allFinished: boolean;
  nextUrl?: string;
  waitType?: WaitType;
  waitParam?: string | number;
};

export type BrowserState = {
  url: string;
  title: string;
  scrollX: number;
  scrollY: number;
  viewport: {
    width: number;
    height: number;
  };
};

export type RoundMessage = {
  role: 'user';
  content: Array<
    | { type: 'input_text'; text: string }
    | { type: 'input_image'; image_url: string; detail: 'auto' }
  >;
};

export type Logger = {
  write(obj: JsonObject): Promise<void>;
};
