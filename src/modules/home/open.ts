/** Where a tile or a search result goes: the tool, or the paywall naming the tool when it is locked. */
import { router } from 'expo-router';
import { exampleIndexOf, setPendingExample, setPendingMoneyTarget } from '../pending';
import { getModule, type ModuleDef } from '../registry';
import { MONEY_TARGET, type TaskDef } from '../tasks';

export function openModule(m: ModuleDef): void {
  router.push(m.route as never);
}

/** A locked tool: say which one on the paywall (it reads `module` and `name`), instead of opening a bare locked screen. */
export function openLocked(m: ModuleDef, name: string): void {
  router.push({ pathname: '/paywall', params: { module: m.id, name } } as never);
}

export function openTask(task: TaskDef): void {
  const money = MONEY_TARGET[task.id];
  if (money) setPendingMoneyTarget(money);
  const index = exampleIndexOf(task.exampleKey);
  if (index !== null) setPendingExample(task.module, index);
  const route = getModule(task.module).route;
  router.push((task.params ? { pathname: route, params: task.params } : route) as never);
}

export function openNumberHelp(): void {
  router.push('/help' as never);
}
