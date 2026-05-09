import * as askUserTool from './ask_user.js';
import * as clickTool from './click.js';
import * as finishRoundTool from './finish_round.js';
import * as keyTool from './key.js';
import * as typeTool from './type.js';

export const toolDefinitions = [
  clickTool.definition,
  typeTool.definition,
  keyTool.definition,
  // askUserTool.definition,
  finishRoundTool.definition,
];

export const actionToolNames = new Set(['click', 'typeText', 'press']);

export async function executeActionTool(page, name, args) {
  if (name === 'click') return clickTool.execute(page, args);
  if (name === 'typeText') return typeTool.execute(page, args);
  if (name === 'press') return keyTool.execute(page, args);
  return { ok: false, error: `未知工具: ${name}` };
}
