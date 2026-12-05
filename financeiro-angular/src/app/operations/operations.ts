import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Infrastructure } from '../infrastructure/infrastructure';

type Page = 'aquisicoes' | 'compras' | 'estoque';
type Product = { id: string; name: string; category: string; unit: string; current: number; minimum: number; target: number };
type Movement = { id: string; product: string; type: string; quantity: number; before: number; after: number; note: string; at: string };
type Acquisition = { id: string; number: string; product: string; category: string; quantity: number; unitCents: number; requester: string; costCenter: string; reason: string; status: 'Rascunho'; };

@Component({ selector: 'app-operations', imports: [FormsModule], templateUrl: './operations.html', styleUrl: './operations.css' })
export class Operations {
  private currentPage: Page = 'aquisicoes';
  @Input({ required: true }) set page(value: Page) { if (this.currentPage !== value) { this.form.set(null); this.editingId.set(null); this.error.set(''); this.message.set(''); } this.currentPage = value; }
  get page(): Page { return this.currentPage; }
  @Input({ required: true }) infrastructure!: Infrastructure;
  @Output() readonly openInfrastructure = new EventEmitter<void>();
  readonly products = signal<Product[]>([]);
  readonly movements = signal<Movement[]>([]);
  readonly acquisitions = signal<Acquisition[]>([]);
  readonly form = signal<'product' | 'movement' | 'purchase' | 'acquisition' | null>(null);
  readonly editingId = signal<string | null>(null);
  readonly error = signal('');
  readonly message = signal('');
  readonly productSearch = signal('');
  readonly acquisitionSearch = signal('');
  readonly purchaseSearch = signal('');
  readonly purchaseStatus = signal('');
  readonly stockStatus = signal('');
  readonly showHistory = signal(false);
  readonly filteredProducts = computed(() => { const q=this.productSearch().trim().toLocaleLowerCase('pt-BR'); const filter=this.stockStatus(); return this.products().filter(p => (!q || [p.name,p.category].some(x=>x.toLocaleLowerCase('pt-BR').includes(q))) && (!filter || this.productStatus(p) === filter)); });
  readonly filteredAcquisitions = computed(() => { const q=this.acquisitionSearch().trim().toLocaleLowerCase('pt-BR'); return this.acquisitions().filter(a=>!q || [a.product,a.category,a.requester,a.costCenter].some(x=>x.toLocaleLowerCase('pt-BR').includes(q))); });
  readonly needsRestock = computed(() => this.products().filter(p=>p.current<p.target).length);
  readonly availableStock = computed(() => this.products().filter(p=>p.current>=p.target).length);
  productDraft: { name:string; category:string; unit:string; current:number|null; minimum:number|null; target:number|null } = {name:'',category:'',unit:'un.',current:0,minimum:0,target:0};
  movementDraft: { productId:string; type:'Entrada'|'Saída'|'Ajuste'; quantity:number|null; note:string } = {productId:'',type:'Entrada',quantity:null,note:''};
  purchaseDraft: { productId:string; requester:string; quantity:number|null; total:number|null; reason:string; costCenter:string; neededDate:string; urgency:string } = {productId:'',requester:'',quantity:1,total:null,reason:'',costCenter:'',neededDate:'',urgency:'Normal'};
  acquisitionDraft: { product:string; category:string; quantity:number|null; unitValue:number|null; requester:string; costCenter:string; reason:string } = {product:'',category:'',quantity:1,unitValue:null,requester:'',costCenter:'',reason:''};
  private nextProduct=1; private nextMovement=1; private nextAcquisition=1;
  get filteredPurchases() { const q=this.purchaseSearch().trim().toLocaleLowerCase('pt-BR'); return this.infrastructure.orders().filter(o=>(!this.purchaseStatus()||o.status===this.purchaseStatus()) && (!q || [o.number,o.item,o.requester,o.costCenter].some(x=>x.toLocaleLowerCase('pt-BR').includes(q)))); }
  formatMoney(cents:number) { return (cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
  productStatus(product:Product) { return product.current<product.target?'Repor':'OK'; }
  suggested(product:Product) { return Math.max(0,product.target-product.current); }
  private whole(value:number|null): value is number { return typeof value==='number' && Number.isSafeInteger(value) && value>=0; }
  private cents(value:number|null): number | null { if(typeof value!=='number'||!Number.isFinite(value)||value<=0||value>1000000000)return null; const c=Math.round(value*100);return c>0&&Math.abs(value*100-c)<0.00001?c:null; }
  private feedback() { this.error.set('');this.message.set(''); }
  close() {this.form.set(null);this.editingId.set(null);this.error.set('');}
  beginProduct(product?:Product) {this.feedback();this.editingId.set(product?.id??null);this.productDraft=product?{name:product.name,category:product.category,unit:product.unit,current:product.current,minimum:product.minimum,target:product.target}:{name:'',category:'',unit:'un.',current:0,minimum:0,target:0};this.form.set('product');}
  saveProduct() {const d=this.productDraft;const editing=this.editingId();if(!d.name.trim()||!d.category.trim()||!d.unit.trim()){this.error.set('Preencha produto, categoria e unidade.');return;}if(!this.whole(d.current)||!this.whole(d.minimum)||!this.whole(d.target)||d.target<d.minimum){this.error.set('Informe quantidades inteiras não negativas e um estoque alvo igual ou maior que o mínimo.');return;}if(this.products().some(p=>p.id!==editing&&p.name.toLocaleLowerCase('pt-BR')===d.name.trim().toLocaleLowerCase('pt-BR'))){this.error.set('Já existe um produto com esse nome.');return;}const old=this.products().find(p=>p.id===editing);const p:Product={id:editing??'produto-'+this.nextProduct++,name:d.name.trim(),category:d.category.trim(),unit:d.unit.trim(),current:d.current,minimum:d.minimum,target:d.target};this.products.update(items=>editing?items.map(item=>item.id===editing?p:item):[...items,p]);if(old&&old.current!==p.current)this.addMovement(p,'Ajuste',p.current,old.current,p.current,'Alteração de saldo no cadastro');if(!old&&p.current>0)this.addMovement(p,'Saldo inicial',p.current,0,p.current,'Saldo informado no cadastro');this.close();this.message.set(editing?'Produto atualizado nesta sessão.':'Produto adicionado nesta sessão.');}
  private addMovement(product:Product,type:string,quantity:number,before:number,after:number,note:string){this.movements.update(items=>[{id:'mov-'+this.nextMovement++,product:product.name,type,quantity,before,after,note,at:new Date().toLocaleString('pt-BR')},...items]);}
  beginMovement(type:'Entrada'|'Saída'|'Ajuste'='Entrada'){this.feedback();this.movementDraft={productId:'',type,quantity:null,note:''};this.form.set('movement');}
  saveMovement(){const d=this.movementDraft;const product=this.products().find(p=>p.id===d.productId);if(!product){this.error.set('Selecione um produto cadastrado.');return;}if(!this.whole(d.quantity)||(d.type!=='Ajuste'&&d.quantity===0)){this.error.set('Informe uma quantidade inteira válida.');return;}if(!d.note.trim()){this.error.set('Informe a justificativa da movimentação.');return;}const next=d.type==='Entrada'?product.current+d.quantity:d.type==='Saída'?product.current-d.quantity:d.quantity;if(!Number.isSafeInteger(next)||next<0){this.error.set('A movimentação não pode deixar saldo negativo ou exceder o limite numérico.');return;}this.products.update(items=>items.map(p=>p.id===product.id?{...p,current:next}:p));this.addMovement(product,d.type,d.quantity,product.current,next,d.note.trim());this.close();this.message.set('Movimentação registrada nesta sessão.');}
  beginPurchase(){this.feedback();this.purchaseDraft={productId:'',requester:'',quantity:1,total:null,reason:'',costCenter:'',neededDate:'',urgency:'Normal'};this.form.set('purchase');}
  savePurchase(){const d=this.purchaseDraft;const product=this.products().find(p=>p.id===d.productId);if(!product){this.error.set('Cadastre e selecione um produto do estoque.');return;}if(!d.requester.trim()||!d.reason.trim()){this.error.set('Preencha solicitante e justificativa.');return;}if(!this.whole(d.quantity)||d.quantity<1||this.cents(d.total)===null){this.error.set('Informe quantidade inteira positiva e valor total válido com até duas casas decimais.');return;}this.infrastructure.newOrder();this.infrastructure.orderDraft={item:product.name,requester:d.requester,quantity:d.quantity,value:d.total,costCenter:d.costCenter,urgency:d.urgency,neededDate:d.neededDate,reason:d.reason,destination:''};const before=this.infrastructure.orders().length;this.infrastructure.saveOrder();if(this.infrastructure.orders().length===before){this.error.set(this.infrastructure.error()||'Não foi possível registrar o pedido.');return;}this.close();this.message.set('Pedido simulado registrado e enviado à fila de Infraestrutura nesta sessão.');}
  beginAcquisition(a?:Acquisition){this.feedback();this.editingId.set(a?.id??null);this.acquisitionDraft=a?{product:a.product,category:a.category,quantity:a.quantity,unitValue:a.unitCents/100,requester:a.requester,costCenter:a.costCenter,reason:a.reason}:{product:'',category:'',quantity:1,unitValue:null,requester:'',costCenter:'',reason:''};this.form.set('acquisition');}
  saveAcquisition(){const d=this.acquisitionDraft;const cents=this.cents(d.unitValue);if(!d.product.trim()||!d.category||!d.requester.trim()||!d.reason.trim()){this.error.set('Preencha produto, categoria, solicitante e justificativa.');return;}if(!this.whole(d.quantity)||d.quantity<1||cents===null||!Number.isSafeInteger(d.quantity*cents)){this.error.set('Informe quantidade inteira positiva e preço unitário válido.');return;}const edit=this.editingId();const existing=this.acquisitions().find(a=>a.id===edit);const id=existing?.id??'aquisicao-'+this.nextAcquisition++;const number=existing?.number??id.replace('aquisicao-','').padStart(3,'0');const a:Acquisition={id,number,product:d.product.trim(),category:d.category,quantity:d.quantity,unitCents:cents,requester:d.requester.trim(),costCenter:d.costCenter.trim(),reason:d.reason.trim(),status:'Rascunho'};this.acquisitions.update(items=>edit?items.map(item=>item.id===edit?a:item):[a,...items]);this.close();this.message.set(edit?'Rascunho atualizado nesta sessão.':'Rascunho de aquisição criado nesta sessão.');}
  deleteAcquisition(a:Acquisition){if(!window.confirm('Excluir o rascunho de aquisição “'+a.product+'” desta demonstração?'))return;this.acquisitions.update(items=>items.filter(item=>item.id!==a.id));if(this.editingId()===a.id)this.close();this.message.set('Rascunho excluído nesta sessão.');}
}
