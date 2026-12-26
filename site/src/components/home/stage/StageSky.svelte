<script lang="ts">
  /**
   * 首页天空窗。沈阳的时间、天气与站点共用，银河和云层是示意景观。
   * 云的体积光预先计算，浏览器只在切换天色时重新着色。动态粒子由 SkyField 统一绘制。
   */
  import { onMount } from 'svelte';

  import cirrus from '@/assets/sky/cirrus.webp?url';
  import galaxy from '@/assets/sky/galaxy.webp?url';
  import near from '@/assets/sky/near.webp?url';
  import ridge from '@/assets/sky/ridge.webp?url';
  import Icon from '@/components/ui/Icon.svelte';
  import { WEATHER } from '@/config';
  import { iCloud, iCloudRain, iMapPin, iMoon, iSnowflake, iSun } from '@/lib/icons.generated';
  import { getAmbient, PHASE_LABEL, startAmbient, type Ambient } from '@/lib/sky/ambient';
  import { SkyField } from '@/lib/sky/field';

  let ambient = $state<Ambient>(getAmbient());
  let now = $state<Date | null>(null);
  let canvas = $state<HTMLCanvasElement>();
  let host = $state<HTMLDivElement>();
  let field: SkyField | null = null;
  let moving = $state(false);
  const id = $props.id();

  onMount(() => {
    startAmbient();
    ambient = getAmbient();
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      now = new Date();
      timer = setTimeout(tick, 60_000 - (now.getTime() % 60_000));
    };
    tick();

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    try {
      field = new SkyField(canvas!, 'dark', ambient, { density: 0.9, maxParticles: 220, still: motion.matches });
    } catch {
      // 画布不可用时仍保留云层、日月和时间。
    }

    const onAmbient = (event: Event) => {
      ambient = (event as CustomEvent<Ambient>).detail;
      field?.setScene(ambient);
    };
    let visible = false;
    const syncMotion = () => {
      const active = visible && !document.hidden;
      moving = active && !motion.matches;
      if (!moving) resetPointer();
      field?.setStill(motion.matches);
      if (active) field?.start();
      else field?.stop();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    });
    io.observe(host!);
    const ro = new ResizeObserver(() => field?.resize());
    ro.observe(canvas!);
    window.addEventListener('ambient:change', onAmbient);
    document.addEventListener('visibilitychange', syncMotion);
    motion.addEventListener('change', syncMotion);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('ambient:change', onAmbient);
      document.removeEventListener('visibilitychange', syncMotion);
      motion.removeEventListener('change', syncMotion);
      io.disconnect();
      ro.disconnect();
      field?.destroy();
      field = null;
    };
  });

  function onPointer(event: PointerEvent) {
    if (!moving || !host || event.pointerType === 'touch') return;
    const { left, top, width, height } = host.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;
    host.style.setProperty('--mx', String(x / width - 0.5));
    host.style.setProperty('--my', String(y / height - 0.5));
    field?.pointerMove(x, y);
  }

  function resetPointer() {
    host?.style.removeProperty('--mx');
    host?.style.removeProperty('--my');
    field?.pointerLeave();
  }

  // ── 时间与日月 ─────────────────────────────────────────────────────────────

  const fmt = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('zh-CN', { timeZone: WEATHER.timeZone, ...options }).format(date);

  const time = $derived(now ? fmt(now, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '--:--');
  const date = $derived(now ? fmt(now, { month: 'long', day: 'numeric', weekday: 'long' }) : '');
  const report = $derived(ambient.preview ? null : ambient.report);

  /** 作者那边的「一天中的第几分钟」。 */
  const minuteOfDay = $derived.by(() => {
    if (!now) return 720;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: WEATHER.timeZone,
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    return get('hour') * 60 + get('minute');
  });

  const sun = $derived(report?.sun ?? { sunrise: 360, sunset: 1080 });
  const isDay = $derived(minuteOfDay >= sun.sunrise && minuteOfDay < sun.sunset);

  /** 天体在弧上的位置 0..1：白天按日出到日落，夜里按日落到次日日出。 */
  const progress = $derived.by(() => {
    if (isDay) return (minuteOfDay - sun.sunrise) / (sun.sunset - sun.sunrise);
    const night = 1440 - sun.sunset + sun.sunrise;
    const since = minuteOfDay >= sun.sunset ? minuteOfDay - sun.sunset : minuteOfDay + 1440 - sun.sunset;
    return since / night;
  });

  /** 预览模式下天体跟着预览的时段走，放在弧上一个合适的位置。 */
  const body = $derived.by(() => {
    if (ambient.preview) {
      const preset = { dawn: 0.06, day: 0.5, dusk: 0.94, night: 0.5 }[ambient.phase];
      return { kind: ambient.phase === 'night' ? 'moon' : 'sun', u: preset };
    }
    return { kind: isDay ? 'sun' : 'moon', u: progress };
  });

  const hhmm = (m: number) =>
    `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
  const until = $derived.by(() => {
    const target = isDay ? sun.sunset : sun.sunrise;
    let diff = target - minuteOfDay;
    if (diff < 0) diff += 1440;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return `距${isDay ? '日落' : '日出'} ${h ? `${h} 小时 ` : ''}${m} 分`;
  });

  // 弧：viewBox 400×200，地平线在 y=196。
  const ARC = { cx: 200, cy: 196, rx: 184, ry: 160 };
  const point = (u: number) => ({
    x: ARC.cx - ARC.rx * Math.cos(Math.PI * u),
    y: ARC.cy - ARC.ry * Math.sin(Math.PI * u),
  });
  const bodyPos = $derived(point(Math.min(1, Math.max(0, body.u))));
  // 破晓和黄昏各跨过日出、日落。换成月亮时，霞光仍留在太阳沉下去的一侧。
  const light = $derived(
    body.kind === 'moon' && (ambient.phase === 'dawn' || ambient.phase === 'dusk')
      ? point(ambient.phase === 'dawn' ? 0 : 1)
      : bodyPos
  );
  const arcStart = `M${ARC.cx - ARC.rx} ${ARC.cy}A${ARC.rx} ${ARC.ry} 0 0 1`;

  /** 月相 0..1（0 新月、0.5 满月），以 2000-01-06 18:14 UTC 的新月为基准。 */
  const moonPhase = $derived.by(() => {
    if (!now) return 0.5;
    const elapsed = now.getTime() - Date.UTC(2000, 0, 6, 18, 14);
    const cycles = elapsed / 86_400_000 / 29.530588853;
    return cycles - Math.floor(cycles);
  });
  /** 月亮被照亮部分的轮廓（以月心为原点，半径 r）。 */
  function moonPath(p: number, r: number): string {
    const k = Math.cos(2 * Math.PI * p);
    const rx = Math.abs(k) * r;
    const waxing = p < 0.5;
    const limb = `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}`;
    // 蛾眉时明暗交界线朝亮边鼓，凸月时朝暗边鼓。
    const bulgeToLit = k > 0;
    const sweep = waxing ? (bulgeToLit ? 0 : 1) : bulgeToLit ? 1 : 0;
    return `${limb}A${rx.toFixed(2)} ${r} 0 0 ${sweep} 0 ${-r}Z`;
  }

  // ── 天气 ───────────────────────────────────────────────────────────────────

  const weatherIcon = $derived(
    {
      clear: body.kind === 'sun' ? iSun : iMoon,
      cloudy: iCloud,
      overcast: iCloud,
      fog: iCloud,
      drizzle: iCloudRain,
      rain: iCloudRain,
      thunder: iCloudRain,
      snow: iSnowflake,
    }[ambient.weather]
  );

  const PREVIEW_LABEL: Record<Ambient['weather'], string> = {
    clear: '晴',
    cloudy: '多云',
    overcast: '阴',
    fog: '雾',
    drizzle: '毛毛雨',
    rain: '雨',
    snow: '雪',
    thunder: '雷雨',
  };

  const overcast = $derived(['overcast', 'drizzle', 'rain', 'thunder'].includes(ambient.weather));
  const starry = $derived(ambient.phase === 'night' && ['clear', 'cloudy'].includes(ambient.weather));

  // 两幅灰度云图共用一组从背光面到受光边缘的色阶，保留原始透明度。
  const tones = {
    day:   [0x4474be, 0x76a2df, 0xa9caf3, 0xcfe6fc, 0xf3faff, 0xfffefa],
    dawn:  [0x484880, 0x7a72ad, 0xb298c8, 0xe2b6c7, 0xffd4bd, 0xfff4d7],
    dusk:  [0x342d6f, 0x644386, 0x994e83, 0xc96181, 0xfa985f, 0xffeba8],
    night: [0x060c28, 0x0e193d, 0x1d2e62, 0x2b4582, 0x435e9e, 0x84ace3],
  };
  const channel = (phase: Ambient['phase'], shift: number) =>
    tones[phase].map((color) => ((color >> shift) & 255) / 255).join(' ');
</script>

<div
  class="sky"
  bind:this={host}
  data-phase={ambient.phase}
  data-weather={ambient.weather}
  class:overcast
  class:paused={!moving}
  onpointermove={onPointer}
  onpointerleave={resetPointer}
  role="presentation"
>
  <div class="scene" aria-hidden="true">
    <svg width="0" height="0">
      <defs>
        <filter id="{id}-tint" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
          <feComponentTransfer>
            <feFuncR type="table" tableValues={channel(ambient.phase, 16)} />
            <feFuncG type="table" tableValues={channel(ambient.phase, 8)} />
            <feFuncB type="table" tableValues={channel(ambient.phase, 0)} />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>

    {#if starry}
      <img class="galaxy" src={galaxy} alt="" />
    {/if}
    {#if ambient.phase !== 'night' || ambient.weather !== 'clear'}
      <div class="cirrus" style:mask-image="url({cirrus})"></div>
    {/if}
    <!-- 星与风远在云后，降水时再把同一块画布提到最前面。 -->
    <canvas class="particles" bind:this={canvas}></canvas>
    <img class="bank ridge" src={ridge} alt="" style:filter="url(#{id}-tint)" />

    <!-- 光源、弧线与天体都用同一坐标系，日月本身保持正圆。 -->
    <div class="orbit">
      <div class="light" style:left="{light.x / 4}%" style:top="{light.y / 2}%"></div>
      <svg class="path" viewBox="0 0 400 200" preserveAspectRatio="none">
        <defs>
          <linearGradient id="{id}-trail">
            <stop offset="0" stop-color="currentColor" stop-opacity="0.16" />
            <stop offset="1" stop-color="currentColor" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <path class="track" d="{arcStart} {ARC.cx + ARC.rx} {ARC.cy}" />
        <path class="trail" d="{arcStart} {bodyPos.x} {bodyPos.y}" stroke="url(#{id}-trail)" />
      </svg>
      <div class="body" class:moon={body.kind === 'moon'} style:left="{bodyPos.x / 4}%" style:top="{bodyPos.y / 2}%">
        {#if body.kind === 'moon'}
          <svg viewBox="-11 -11 22 22">
            <path d={moonPath(moonPhase, 11)} fill="currentColor" />
          </svg>
        {/if}
      </div>
    </div>

    <img class="bank near" src={near} alt="" style:filter="url(#{id}-tint)" />
    <div class="veil"></div>
  </div>
  <div class="shade" aria-hidden="true"></div>

  <!-- 文字 -->
  <div class="info">
    <p class="label"><Icon icon={iMapPin} size={13} />{WEATHER.name} · 此刻</p>
    <p class="time tabular">{time}</p>
    <p class="sub">{date}<span class="dot">·</span>{PHASE_LABEL[ambient.phase]}</p>
    <div class="weather">
      <Icon icon={weatherIcon} size={22} />
      {#if report}
        <span class="w-label">{report.label}</span>
        {#if report.temperature !== null}<span class="w-temp tabular">{report.temperature}°</span>{/if}
      {:else if ambient.preview}
        <span class="w-label">{PREVIEW_LABEL[ambient.weather]}</span><span class="w-note">预览</span>
      {:else}
        <span class="w-label">天气加载中</span>
      {/if}
    </div>
    {#if report?.sun}
      <p class="sun-line tabular">
        日出 {hhmm(report.sun.sunrise)}<span class="dot">·</span>日落 {hhmm(report.sun.sunset)}
        <span class="until"><span class="dot">·</span>{until}</span>
      </p>
    {/if}
  </div>
</div>

<style>
  .sky {
    --mx: 0;
    --my: 0;
    --top: #084bb2;
    --mid: #2698ec;
    --horizon: #bcf0ff;
    --glow: #fff5bb;
    --disc: #fffef3;
    --haze: #e0f6ff;
    --ray: 255 254 229;
    --shade: 3 42 108;
    position: absolute;
    inset: 0;
    overflow: hidden;
    isolation: isolate;
    border-radius: inherit;
    container-type: inline-size;
    color: white;
  }
  .sky[data-phase='dawn'] {
    --top: #384d97;
    --mid: #a298d6;
    --horizon: #ffbd9e;
    --glow: #ffad70;
    --disc: #fff9d9;
    --haze: #ffd9c0;
    --ray: 255 222 189;
    --shade: 33 29 91;
  }
  .sky[data-phase='dusk'] {
    --top: #292968;
    --mid: #995297;
    --horizon: #ff9860;
    --glow: #ff863b;
    --disc: #fff5bd;
    --haze: #ffb28a;
    --ray: 255 181 110;
    --shade: 37 21 84;
  }
  .sky[data-phase='night'] {
    --top: #040922;
    --mid: #10265b;
    --horizon: #667dc2;
    --glow: #9cbdff;
    --haze: #92b5ff;
    --ray: 165 199 255;
    --shade: 3 9 36;
  }
  .scene,
  .particles,
  .shade,
  .veil,
  .path {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .scene {
    background:
      radial-gradient(75% 59% at 70% 94%, var(--haze), transparent 86%),
      linear-gradient(var(--top), var(--mid) 44%, var(--horizon) 80%);
    isolation: isolate;
  }
  .galaxy,
  .cirrus,
  .bank {
    position: absolute;
    max-width: none;
    transition: transform 850ms var(--ease-out-expo);
  }
  .galaxy {
    inset: -2%;
    width: 104%;
    height: 104%;
    mix-blend-mode: screen;
    transform: translate(calc(var(--mx) * -5px), calc(var(--my) * -3px));
  }
  .cirrus {
    inset: -19% -14% 13%;
    mask-size: 100% 100%;
    background: var(--haze);
    opacity: 0.48;
    animation: drift 53s ease-in-out infinite alternate;
  }
  .bank {
    --drift: 2.9%;
    width: 116%;
    left: -8%;
    bottom: -5%;
    transform: translate(calc(var(--mx) * var(--depth)), calc(var(--my) * var(--depth) * 0.5));
    animation: drift 41s -16s ease-in-out infinite alternate;
  }
  .ridge {
    --depth: -16px;
    height: 83%;
    opacity: 0.84;
  }
  .near {
    --depth: -38px;
    --drift: 3.9%;
    height: 47%;
    animation-duration: 29s;
    animation-delay: -13s;
  }

  .orbit {
    position: absolute;
    inset: 9% 7.5% 25% 44%;
    transform: translate(calc(var(--mx) * -7px), calc(var(--my) * -4px));
    transition: transform 850ms var(--ease-out-expo);
  }
  .light {
    position: absolute;
    width: 168%;
    aspect-ratio: 1;
    translate: -50% -50%;
    background: radial-gradient(
      closest-side,
      var(--disc),
      rgb(var(--ray) / 0.54) 8%,
      rgb(var(--ray) / 0.21) 27%,
      rgb(var(--ray) / 0.08) 52%,
      transparent
    );
    mix-blend-mode: screen;
  }
  /* 有明有暗的扇形光束，靠近光源和远离光源时都渐隐。 */
  .light::after {
    content: '';
    position: absolute;
    inset: 0;
    background: conic-gradient(
      from 12deg, transparent, rgb(var(--ray) / 0.13) 5deg, transparent 9deg,
      transparent 75deg, rgb(var(--ray) / 0.17) 83deg, transparent 92deg,
      transparent 116deg, rgb(var(--ray) / 0.17) 120deg, transparent 122deg,
      transparent 147deg, rgb(var(--ray) / 0.19) 156deg, transparent 170deg,
      transparent 187deg, rgb(var(--ray) / 0.23) 193deg, transparent 196deg,
      rgb(var(--ray) / 0.28) 202deg, transparent 209deg, rgb(var(--ray) / 0.09) 213deg,
      transparent 215deg, rgb(var(--ray) / 0.24) 239deg, transparent 245deg,
      transparent 257deg, rgb(var(--ray) / 0.14) 259deg, transparent 262deg,
      transparent 275deg, rgb(var(--ray) / 0.21) 288deg, transparent 304deg,
      rgb(var(--ray) / 0.1) 315deg, transparent 319deg, transparent
    );
    mask-image: radial-gradient(closest-side, transparent, black 20%, transparent);
    animation: shimmer 14s ease-in-out alternate infinite;
  }
  [data-phase='night'] .light {
    width: 89%;
    opacity: 0.48;
  }
  [data-phase='night'] .light::after {
    display: none;
  }
  .path {
    color: var(--disc);
    overflow: visible;
    fill: none;
    stroke-linecap: round;
  }
  .path path {
    vector-effect: non-scaling-stroke;
  }
  .track {
    stroke: currentColor;
    stroke-opacity: 0.56;
    stroke-width: 1.3;
    stroke-dasharray: 1 6;
  }
  .trail {
    stroke-width: 1.55;
  }
  .body {
    position: absolute;
    width: clamp(20px, 3.4cqw, 40px);
    aspect-ratio: 1;
    border-radius: 50%;
    translate: -50% -50%;
    background: var(--disc);
    box-shadow:
      0 0 12px 3px var(--glow),
      0 0 48px 13px var(--glow);
  }
  .body.moon {
    width: clamp(17px, 2.8cqw, 32px);
    background: #475a89;
    color: #fffef5;
    box-shadow: 0 0 26px rgb(184 209 255 / 0.55);
  }
  .moon svg {
    filter: drop-shadow(0 0 4px rgb(223 234 255 / 0.75));
  }

  /* 厚云收敛光束和色彩。雨雪粒子留在最前面，雾与云海交界处最厚。 */
  [data-weather='cloudy'] .galaxy {
    opacity: 0.42;
  }
  [data-weather='cloudy'] .cirrus,
  .overcast .cirrus {
    opacity: 0.82;
  }
  .overcast .particles,
  [data-weather='snow'] .particles {
    z-index: 1;
  }
  .overcast .scene {
    filter: saturate(0.42) brightness(0.83);
  }
  .overcast .light,
  [data-weather='fog'] .light,
  [data-weather='snow'] .light {
    opacity: 0.16;
  }
  [data-weather='fog'] .veil {
    background: linear-gradient(transparent, var(--haze) 80%);
    opacity: 0.65;
  }
  [data-weather='snow'] .scene {
    filter: saturate(0.62);
  }
  .shade {
    background: radial-gradient(
      ellipse 460px 90% at 11% 44%,
      rgb(var(--shade) / 0.48), rgb(var(--shade) / 0.59) 48%, transparent 88%
    );
  }
  [data-phase='night'] .shade {
    opacity: 0.68;
  }
  [data-weather='fog'] .shade {
    opacity: 1;
  }

  /* ── 文字 ── */
  .info {
    position: absolute;
    top: 0;
    left: 0;
    padding: clamp(1.1rem, 3.4vw, 2.4rem) clamp(1.25rem, 4vw, 3rem);
    text-shadow: 0 1px 5px rgb(4 18 58 / 0.24), 0 2px 18px rgb(3 11 38 / 0.18);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.8125rem;
    letter-spacing: 0.04em;
    opacity: 0.94;
  }
  .time {
    margin-top: 0.15rem;
    font-size: clamp(2.75rem, 1.6rem + 4.6vw, 5.25rem);
    line-height: 1;
    font-weight: 600;
    letter-spacing: -0.045em;
  }
  .sub {
    margin-top: 0.55rem;
    font-size: 0.9375rem;
    opacity: 0.95;
  }
  .dot {
    margin-inline: 0.45em;
    opacity: 0.55;
  }
  .weather {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: clamp(0.75rem, 2vw, 1.4rem);
  }
  .w-label {
    font-size: 1rem;
    font-weight: 600;
  }
  .w-temp {
    font-size: 1.5rem;
    font-weight: 300;
    letter-spacing: -0.02em;
  }
  .w-note {
    padding: 0.05rem 0.5rem;
    border-radius: 999px;
    font-size: 0.6875rem;
    background: rgb(255 255 255 / 0.18);
  }
  .sun-line {
    margin-top: 0.35rem;
    font-size: 0.8125rem;
  }

  @container (640px <= width < 960px) {
    .shade {
      background: radial-gradient(ellipse 340px 90% at 8% 44%, rgb(var(--shade) / 0.59) 43%, transparent 88%);
    }
    .until {
      display: block;
      margin-top: 0.1rem;
    }
    .until .dot {
      display: none;
    }
    .ridge {
      height: 74%;
    }
  }

  @container (width < 640px) {
    .orbit {
      inset: 11% 6.5% 39% max(50%, 162px);
    }
    .ridge {
      --depth: -10px;
      height: 53%;
    }
    .near {
      --depth: -22px;
      height: 37%;
    }
    .bank {
      width: 142%;
      left: -13%;
    }
    .sun-line {
      display: none;
    }
    .shade {
      background: radial-gradient(ellipse 78% 104% at 10% 43%, rgb(var(--shade) / 0.59) 37%, transparent 82%);
    }
    .galaxy {
      left: -11%;
      width: 133%;
    }
    .sub {
      font-size: 0.8125rem;
    }
    .trail {
      stroke-width: 1.2;
    }
  }

  @keyframes drift {
    from { translate: calc(-1 * var(--drift, 9%)) 0; }
    to { translate: var(--drift, 9%) 2%; }
  }
  @keyframes shimmer {
    from { rotate: -4deg; opacity: 0.54; }
    to { rotate: 3deg; opacity: 1; }
  }
  .paused .bank,
  .paused .cirrus,
  .paused .light::after {
    animation-play-state: paused;
  }
  @media (prefers-reduced-motion: reduce) {
    .bank,
    .cirrus,
    .light::after {
      animation: none;
    }
  }
</style>
