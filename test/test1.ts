import { connectFirstTab } from "../src/browser.js";
import { executeActionTool } from "../src/tool/index.js";

const { browser, page } = await connectFirstTab()

console.log(
  await executeActionTool(page, 'click', JSON.parse("{\"x\":143,\"y\":500}")),
  await executeActionTool(page, 'typeText', JSON.parse("{\"text\":\"aaa\"}")),
)

browser.disconnect()
