import * as askUserTool from './ask_user.js';
import * as clickTool from './click.js';
import * as finishRoundTool from './finish_round.js';
import * as keyTool from './key.js';
import * as mousedownTool from './mousedown.js';
import * as mousemoveTool from './mousemove.js';
import * as mouseupTool from './mouseup.js';
import * as mousewheelTool from './mousewheel.js';
import * as typeTextTool from './type_text.js';

const tools = [
  clickTool,
  mousemoveTool,
  mousedownTool,
  mouseupTool,
  mousewheelTool,
  typeTextTool,
  keyTool,
  // askUserTool,
  finishRoundTool,
]
const toolRecords = tools.reduce((obj, tool) => {
  obj[tool.definition.name] = tool.execute
  return obj
}, {})

export const toolDefinitions = tools.map(tool => ({ ...tool.definition }))

console.log(toolDefinitions)


export function executeActionTool(page, name, args) {
  const tool = toolRecords[name]
  if (tool) {
    return tool(page, args)
  } else {
    return { ok: false, error: `未知工具: ${name}` };
  }
}
