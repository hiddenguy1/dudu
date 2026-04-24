/** 宠物所有可能的状态 */
export type PetState =
  | 'idle'
  | 'walk'
  | 'happy'
  | 'thinking'
  | 'speaking'
  | 'confused'
  | 'sleepy'
  | 'hatch'
  | 'listen'
  | 'run'
  | 'point';

/** 状态转换触发器 */
export type Trigger =
  | 'user_click'
  | 'agent_start_think'
  | 'agent_stream'
  | 'agent_tool_call'
  | 'agent_done'
  | 'agent_error'
  | 'idle_timeout'
  | 'wake_up'
  | 'hatch_complete'
  | 'start_walk'
  | 'stop_walk'
  | 'start_listen'
  | 'stop_listen'
  | 'start_run'
  | 'stop_run'
  | 'point_at'
  | 'point_done';

/** 状态变更回调 */
type StateChangeCallback = (state: PetState, animation: string) => void;

/** 状态 → 对应动画名称映射 */
const STATE_ANIMATION_MAP: Record<PetState, string> = {
  idle: 'idle',
  walk: 'walk',
  happy: 'happy',
  thinking: 'thinking',
  speaking: 'speaking',
  confused: 'confused',
  sleepy: 'sleepy',
  hatch: 'hatch',
  listen: 'listen',
  run: 'run',
  point: 'point',
};

/**
 * 转换规则表
 * key = "currentState:trigger" → 目标状态
 * 通配符 "*" 表示任意当前状态
 */
const TRANSITIONS: Record<string, PetState> = {
  '*:user_click': 'happy',
  '*:agent_start_think': 'thinking',
  '*:agent_stream': 'speaking',
  '*:agent_tool_call': 'thinking',
  '*:agent_error': 'confused',
  '*:wake_up': 'idle',
  '*:hatch_complete': 'idle',
  '*:start_walk': 'walk',
  '*:stop_walk': 'idle',
  '*:start_listen': 'listen',
  '*:stop_listen': 'idle',
  '*:start_run': 'run',
  '*:stop_run': 'idle',
  '*:point_at': 'point',
  '*:point_done': 'idle',
};

/** 需要延迟执行的转换 */
const DELAYED_TRANSITIONS: Partial<Record<Trigger, number>> = {
  agent_done: 3_000,
};

/**
 * 宠物动画状态机
 * - 管理状态转换规则
 * - 支持延迟转换（如 agent_done → idle 延迟 3s）
 * - 空闲超时 → sleepy
 */
export class PetStateMachine {
  private currentState: PetState = 'idle';
  private onChange: StateChangeCallback;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private delayedTimer: ReturnType<typeof setTimeout> | null = null;

  private static readonly IDLE_TIMEOUT = 300_000; // 300s
  // @ts-expect-error reserved for future use
  private static readonly DONE_DELAY = 3_000; // 3s

  constructor(onChange: StateChangeCallback) {
    this.onChange = onChange;
    this.resetIdleTimer();
  }

  /** 触发状态转换 */
  transition(trigger: string): void {
    this.clearDelayedTimer();

    // 检查是否需要延迟转换
    const delay = DELAYED_TRANSITIONS[trigger as Trigger];
    if (delay !== undefined) {
      this.delayedTimer = setTimeout(() => {
        this.applyTransition(trigger);
      }, delay);
      return;
    }

    this.applyTransition(trigger);
  }

  /** 获取当前状态 */
  getCurrentState(): PetState {
    return this.currentState;
  }

  /** 重置到 idle */
  reset(): void {
    this.clearDelayedTimer();
    this.setState('idle');
  }

  /** 销毁，清理定时器 */
  destroy(): void {
    this.clearDelayedTimer();
    this.clearIdleTimer();
  }

  // ---- 内部方法 ----

  private applyTransition(trigger: string): void {
    const specific = `${this.currentState}:${trigger}`;
    const wildcard = `*:${trigger}`;
    const next = TRANSITIONS[specific] ?? TRANSITIONS[wildcard];
    if (next && next !== this.currentState) {
      this.setState(next);
    }
  }

  private setState(state: PetState): void {
    this.currentState = state;
    const animation = STATE_ANIMATION_MAP[state];
    this.onChange(state, animation);
    this.resetIdleTimer();
  }

  private resetIdleTimer(): void {
    this.clearIdleTimer();
    if (this.currentState === 'idle') {
      this.idleTimer = setTimeout(() => {
        this.setState('sleepy');
      }, PetStateMachine.IDLE_TIMEOUT);
    }
  }

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private clearDelayedTimer(): void {
    if (this.delayedTimer !== null) {
      clearTimeout(this.delayedTimer);
      this.delayedTimer = null;
    }
  }
}

export default PetStateMachine;
