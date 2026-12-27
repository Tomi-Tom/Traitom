/**
 * Le trait en cours, le mien ou celui de quelqu'un d'autre. Il change soixante fois par
 * seconde : la feuille le lit directement, sans repasser par React à chaque point.
 */
import { LONGUEUR_ENCRE, Plume, type Encre } from '@traitom/engine';

export class TraitVif {
  de: number | null = null;
  points: number[] = [];
  /** La main s'est levée : la ligne est finie, reste à la poser ou à la refaire. */
  leve = false;
  /** Change quand on repart d'une ligne neuve. */
  serie = 0;
  private plume: Plume | null = null;
  private readonly abonnes = new Set<() => void>();
  private cliche = '';

  abonner = (f: () => void): (() => void) => {
    this.abonnes.add(f);
    return () => this.abonnes.delete(f);
  };
  private dire(): void {
    this.cliche = `${this.de ?? ''}|${this.points.length > 0 ? 1 : 0}|${this.leve ? 1 : 0}|${this.serie}`;
    for (const f of this.abonnes) f();
  }
  /** Pour React : ne change qu'au début, au lever et à l'effacement. */
  etat = (): string => this.cliche;

  get reste(): number {
    return this.plume?.reste ?? 1;
  }
  get valable(): boolean {
    return this.plume?.valable ?? false;
  }
  get fini(): boolean {
    return this.plume?.fini ?? false;
  }

  /** Je pose le crayon. */
  commencer(de: number, encre: Encre): void {
    this.plume = new Plume(LONGUEUR_ENCRE[encre]);
    this.de = de;
    this.points = this.plume.points;
    this.leve = false;
    this.serie += 1;
    this.dire();
  }
  /** J'avance ; rend les points vraiment ajoutés. */
  aller(x: number, y: number): number[] {
    if (!this.plume || this.leve) return [];
    const n = this.points.length;
    this.plume.aller(x, y);
    const neufs = this.points.slice(n);
    if (n === 0 && neufs.length) this.dire();
    return neufs;
  }
  lever(): void {
    if (this.leve || this.points.length === 0) return;
    this.leve = true;
    this.dire();
  }
  /** Un bout de trait venu du salon. */
  recevoir(de: number, p: readonly number[], debut: boolean): void {
    if (debut || this.de !== de) {
      this.plume = null;
      this.de = de;
      this.points = [];
      this.leve = false;
      this.serie += 1;
    }
    this.points.push(...p);
    this.dire();
  }
  effacer(): void {
    if (this.de === null && this.points.length === 0) return;
    this.plume = null;
    this.de = null;
    this.points = [];
    this.leve = false;
    this.serie += 1;
    this.dire();
  }
}
