export interface HUDState {
  hp:        number;
  maxHp:     number;
  shards:    number;
  bankShards: number;
  attack:    number;
  defense:   number;
  level:     number;
  log:       string[];
}

const CSS = `
#cn-hud {
  position: absolute;
  top: 0; left: 0;
  width: 100%; height: 100%;
  pointer-events: none;
  font-family: 'Courier New', monospace;
  color: #00ffcc;
  z-index: 10;
}
#cn-stats {
  position: absolute;
  top: 10px; left: 12px;
  background: rgba(10,0,20,0.75);
  border: 1px solid #00ffcc44;
  padding: 8px 14px;
  min-width: 200px;
  font-size: 13px;
  line-height: 1.7;
  text-shadow: 0 0 6px #00ffcc;
}
#cn-hp-bar-wrap {
  width: 100%;
  height: 6px;
  background: #1a0a2e;
  border: 1px solid #ff00ff44;
  margin: 4px 0;
  border-radius: 2px;
  overflow: hidden;
}
#cn-hp-bar {
  height: 100%;
  background: linear-gradient(90deg, #ff0066, #ff00ff);
  box-shadow: 0 0 8px #ff00ff;
  transition: width 0.15s ease-out;
}
#cn-log {
  position: absolute;
  bottom: 12px; left: 12px;
  width: 380px;
  background: rgba(10,0,20,0.7);
  border: 1px solid #ffffff11;
  padding: 6px 10px;
  font-size: 11px;
  line-height: 1.6;
  color: #aaaacc;
  max-height: 90px;
  overflow: hidden;
  display: flex;
  flex-direction: column-reverse;
}
#cn-log .log-entry { opacity: 0.9; }
#cn-log .log-entry:first-child { color: #ffffff; opacity: 1.0; }
#cn-level {
  position: absolute;
  top: 10px; right: 12px;
  background: rgba(10,0,20,0.75);
  border: 1px solid #ff00ff44;
  padding: 6px 14px;
  font-size: 13px;
  color: #ff00ff;
  text-shadow: 0 0 8px #ff00ff;
}
.flash { animation: flash 0.25s ease-out; }
@keyframes flash {
  0%   { background: rgba(255,0,102,0.35); }
  100% { background: transparent; }
}
`;

export class UIOverlay {
  private container: HTMLElement;
  private statsEl:   HTMLElement;
  private hpBarEl:   HTMLElement;
  private logEl:     HTMLElement;
  private levelEl:   HTMLElement;

  constructor(parentSelector = "#game-container") {
    const parent = document.querySelector(parentSelector) as HTMLElement;
    if (!parent) throw new Error(`UIOverlay: parent '${parentSelector}' not found`);
    parent.style.position = "relative";

    // Inject CSS once
    if (!document.getElementById("cn-hud-styles")) {
      const style = document.createElement("style");
      style.id = "cn-hud-styles";
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    this.container = document.createElement("div");
    this.container.id = "cn-hud";
    this.container.innerHTML = `
      <div id="cn-stats">
        <div id="cn-hp-label">HP: <span id="cn-hp-val">—</span></div>
        <div id="cn-hp-bar-wrap"><div id="cn-hp-bar" style="width:100%"></div></div>
        <div>ATK: <span id="cn-atk">—</span>  DEF: <span id="cn-def">—</span></div>
        <div style="color:#ffff00;text-shadow:0 0 6px #ffff00">
          ◈ Run: <span id="cn-shards">0</span>  Bank: <span id="cn-bank">0</span>
        </div>
      </div>
      <div id="cn-level">LEVEL <span id="cn-lvl">1</span></div>
      <div id="cn-log"></div>
    `;
    parent.appendChild(this.container);

    this.statsEl = this.container.querySelector("#cn-stats")!;
    this.hpBarEl = this.container.querySelector("#cn-hp-bar")!;
    this.logEl   = this.container.querySelector("#cn-log")!;
    this.levelEl = this.container.querySelector("#cn-level")!;
  }

  update(state: HUDState): void {
    const pct = Math.max(0, Math.round((state.hp / state.maxHp) * 100));
    (this.container.querySelector("#cn-hp-val")  as HTMLElement).textContent = `${state.hp}/${state.maxHp}`;
    (this.container.querySelector("#cn-atk")     as HTMLElement).textContent = String(state.attack);
    (this.container.querySelector("#cn-def")     as HTMLElement).textContent = String(state.defense);
    (this.container.querySelector("#cn-shards")  as HTMLElement).textContent = String(state.shards);
    (this.container.querySelector("#cn-bank")    as HTMLElement).textContent = String(state.bankShards);
    (this.container.querySelector("#cn-lvl")     as HTMLElement).textContent = String(state.level);
    this.hpBarEl.style.width = `${pct}%`;
  }

  flashDamage(): void {
    this.statsEl.classList.remove("flash");
    // Force reflow to restart animation
    void (this.statsEl as HTMLElement & { offsetWidth: number }).offsetWidth;
    this.statsEl.classList.add("flash");
  }

  appendLog(message: string): void {
    const entry = document.createElement("div");
    entry.className = "log-entry";
    entry.textContent = message;
    this.logEl.prepend(entry);
    // Keep max 6 visible entries
    while (this.logEl.children.length > 6) {
      this.logEl.removeChild(this.logEl.lastChild!);
    }
  }

  destroy(): void {
    this.container.remove();
  }
}