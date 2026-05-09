import * as askUserTool from './ask_user';
import * as clickTool from './click';
import * as finishRoundTool from './finish_round';
import * as keyTool from './key';
import * as mousedownTool from './mousedown';
import * as mousemoveTool from './mousemove';
import * as mouseupTool from './mouseup';
import * as mousewheelTool from './mousewheel';
import * as typeTextTool from './type_text';
import type { Page } from 'puppeteer-core';
import type { JsonObject, ToolDefinition, ToolExecute, ToolModule, ToolResult } from '../types';

const tools: ToolModule<any>[] = [
  clickTool,
  mousemoveTool,
  mousedownTool,
  mouseupTool,
  mousewheelTool,
  typeTextTool,
  keyTool,
  // askUserTool,
  finishRoundTool,
];

const toolRecords = tools.reduce<Record<string, ToolExecute<any>>>((obj, tool) => {
  if (tool.execute) {
    obj[tool.definition.name] = tool.execute;
  }
  return obj
}, {})

export const toolDefinitions: ToolDefinition[] = tools.map(tool => ({ ...tool.definition }))

export function executeActionTool(page: Page, name: string, args: JsonObject): Promise<ToolResult> | ToolResult {
  const tool = toolRecords[name]
  if (tool) {
    return tool(page, args)
  } else {
    return { ok: false, error: `未知工具: ${name}` };
  }
}
