// jsdom ne sait pas peindre : la toile rend « rien », comme un navigateur sans canvas.
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];

// Ni prévenir quand une boîte change de taille.
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom n'a pas de pointeur : un clic de souris, avec ce que le jeu lit en plus.
if (typeof window.PointerEvent === 'undefined') {
  class Pointeur extends MouseEvent {
    readonly pointerId: number;
    readonly isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.isPrimary = init.isPrimary ?? true;
    }
  }
  window.PointerEvent = Pointeur as unknown as typeof PointerEvent;
}
