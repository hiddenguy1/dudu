import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'dudu_growth';
const EXP_PER_LEVEL = 100;

interface GrowthData {
  level: number;
  exp: number;
}

function loadGrowth(): GrowthData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as GrowthData;
      return { level: data.level ?? 1, exp: data.exp ?? 0 };
    }
  } catch {
    // ignore
  }
  return { level: 1, exp: 0 };
}

function saveGrowth(data: GrowthData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/**
 * 成长系统 Hook
 * - 经验值 & 等级管理
 * - localStorage 持久化
 * - 每 100 exp 升一级
 */
export function useGrowth() {
  const [growth, setGrowth] = useState<GrowthData>(loadGrowth);

  // 持久化
  useEffect(() => {
    saveGrowth(growth);
  }, [growth]);

  const addExp = useCallback((amount: number, _reason?: string) => {
    setGrowth((prev) => {
      let newExp = prev.exp + amount;
      let newLevel = prev.level;
      while (newExp >= EXP_PER_LEVEL) {
        newExp -= EXP_PER_LEVEL;
        newLevel++;
      }
      return { level: newLevel, exp: newExp };
    });
  }, []);

  const expToNext = EXP_PER_LEVEL - growth.exp;

  return {
    level: growth.level,
    exp: growth.exp,
    expToNext,
    addExp,
  };
}

export default useGrowth;
