import { create } from 'zustand';
import type { GameState } from '../utils/helper';

type GameStateUpdate = GameState | ((current: GameState) => GameState);

export interface GameStore {
  gameState: GameState;
  setGameState: (next: GameStateUpdate) => void;
}

export const createGameStore = (initialGameState: GameState) =>
  create<GameStore>()((set) => ({
    gameState: initialGameState,
    setGameState: (next) =>
      set((current) => ({
        gameState: typeof next === 'function' ? next(current.gameState) : next,
      })),
  }));
