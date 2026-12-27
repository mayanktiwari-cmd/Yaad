import test from "node:test";
import assert from "node:assert/strict";
import { todaysTasks } from "../lib/plan";

test("plan prioritises overdue and missed ideas, with one task per reading", () => {
  const recent = ["a","b","c"].map(id => ({id,title:id,checked_at:id,concepts:[
    {title:"Gap",result:"missed" as const},{title:"Maybe",result:"uncertain" as const},
  ]}));
  const tasks = todaysTasks({due:1,recent,links:[],next:null});
  assert.deepEqual(tasks.map(t => t.href),["/revise","/read?id=a#teach","/read?id=b#teach"]);
  assert.equal(todaysTasks({due:0,recent:[],links:[],next:null}).length,0);
});
