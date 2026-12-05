import { Component, Input, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

type Rules = { maxPerYear: number; minMonths: number; channel: string };
type Support = { id: number; date: string; recipientType: string; recipient: string; supportType: string; value: number; description: string; supplier: string; status: string; budget: string; channel: string; note: string };
@Component({ selector: 'app-donations', imports: [FormsModule], templateUrl: './donations.html', styleUrl: './donations.css' })
export class Donations {
  @Input() rules: Rules | null = null;
  readonly statuses = ['Solicitado', 'Em análise', 'Aprovado', 'Executado', 'Não aprovado'];
  readonly records = signal<Support[]>([]);
  readonly search = signal(''); readonly filter = signal(''); readonly formOpen = signal(false);
  readonly editing = signal<number | null>(null); readonly error = signal(''); readonly message = signal('');
  private nextId = 1;
  draft = this.emptyDraft();
  emptyDraft(): Omit<Support, 'id'> { const now = new Date(); const date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`; return { date, recipientType:'Instituição', recipient:'', supportType:'Produto', value: 0, description:'', supplier:'', status:'Solicitado', budget:'', channel:this.rules?.channel || '', note:'' }; }
  readonly filtered = computed(() => { const q=this.normalize(this.search()); return this.records().filter(r => (!this.filter() || r.status===this.filter()) && (!q || this.normalize(`${r.recipient} ${r.description} ${r.supportType}`).includes(q))); });
  readonly used = computed(() => this.records().filter(r => ['Aprovado','Executado'].includes(r.status)).reduce((n,r)=>n+r.value,0));
  readonly recipients = computed(() => { const map = new Map<string,{name:string,count:number,total:number}>(); for (const r of this.records()) { const key=this.normalize(r.recipient); const item=map.get(key) || {name:r.recipient,count:0,total:0}; item.count++; item.total+=r.value; map.set(key,item); } return [...map.values()]; });
  normalize(s:string) { return s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR'); }
  money(n:number) { return n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
  dateBR(date:string) { const [y,m,d]=date.split('-'); return `${d}/${m}/${y}`; }
  begin(item?:Support) { this.draft=item ? {date:item.date,recipientType:item.recipientType,recipient:item.recipient,supportType:item.supportType,value:item.value,description:item.description,supplier:item.supplier,status:item.status,budget:item.budget,channel:item.channel,note:item.note} : this.emptyDraft(); this.editing.set(item?.id ?? null); this.error.set(''); this.message.set(''); this.formOpen.set(true); }
  cancel() { this.formOpen.set(false); this.error.set(''); }
  recurrence(): string { const name=this.normalize(this.draft.recipient), date=this.draft.date; if(!name || !date || !this.rules) return ''; const previous=this.records().filter(r=>r.id!==this.editing() && this.normalize(r.recipient)===name && ['Aprovado','Executado'].includes(r.status) && r.date<=date).sort((a,b)=>b.date.localeCompare(a.date)); const annual=previous.filter(r=>r.date.slice(0,4)===date.slice(0,4)).length; const last=previous[0]; let months=Infinity; if(last) { const [y,m,d]=date.split('-').map(Number); const [ly,lm,ld]=last.date.split('-').map(Number); months=(y-ly)*12+m-lm-(d<ld?1:0); } const warnings:string[]=[]; if(annual>=this.rules.maxPerYear) warnings.push(`Limite de ${this.rules.maxPerYear} apoio(s) no ano atingido.`); if(last && months<this.rules.minMonths) warnings.push(`Último apoio em ${this.dateBR(last.date)}; intervalo mínimo de ${this.rules.minMonths} meses.`); return warnings.join(' '); }
  save() { const d=this.draft; if(!d.date || !d.recipient.trim() || !d.description.trim() || d.value===null || !Number.isFinite(Number(d.value)) || Number(d.value)<0) { this.error.set('Preencha data, beneficiário, descrição e um valor válido igual ou maior que zero.'); return; } const id=this.editing() ?? this.nextId++; const record={...d,id,value:Number(d.value),recipient:d.recipient.trim(),description:d.description.trim(),supplier:d.supplier.trim(),budget:d.budget.trim(),channel:d.channel.trim(),note:d.note.trim()}; this.records.update(items=>this.editing()===null ? [...items,record] : items.map(r=>r.id===id?record:r)); this.formOpen.set(false); this.error.set(''); this.message.set('Apoio salvo nesta sessão.'); }
  remove(item:Support) { if (!window.confirm(`Excluir o apoio de “${item.recipient}” desta demonstração?`)) return; this.records.update(items=>items.filter(r=>r.id!==item.id)); if(this.editing()===item.id) this.cancel(); this.message.set('Apoio excluído nesta sessão.'); }
}
