/** 舞台插画的候选尺寸。src 始终保留灯箱用的大图。 */
export interface StageSource {
  src: string;
  srcset?: string;
  sizes?: string;
  width: number;
  height: number;
}

export interface StageImage {
  id: string;
  title: string;
  alt: string;
  day: StageSource;
  /** 夜晚版本。夜里（data-phase=night）显示这一张。 */
  night: StageSource | null;
}

export type StageMode = 'art' | 'sky' | 'music';
