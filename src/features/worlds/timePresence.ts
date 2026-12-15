import { listWorlds, putWorld } from '../../data/worldRepository';
import { leaveWorld, sealTimeEngine } from './timeEngine';

/** 大厅挂载时调用：只有回到意识之海才离开世界。关页面 / 刷新桌面不得在此冻结。 */
export async function leaveWorldsAtHall() {
  const worlds = await listWorlds();
  await Promise.all(
    worlds.map(async (world) => {
      const engine = sealTimeEngine(world.timeEngine);
      if (!engine.inWorld) return;
      await putWorld({ ...world, timeEngine: leaveWorld(engine) });
    }),
  );
}
