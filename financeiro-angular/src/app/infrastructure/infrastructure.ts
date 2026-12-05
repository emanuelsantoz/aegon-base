import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

type OrderStatus = 'Enviado à Infraestrutura' | 'Em cotação' | 'Compra confirmada' | 'Aguardando entrega' | 'Recebido' | 'Devolvido' | 'Cancelado';
type History = { action: string; note: string; at: string };
type Order = { id: string; number: string; item: string; requester: string; quantity: number; cents: number; costCenter: string; urgency: string; neededDate: string; reason: string; supplier: string; destination: string; status: OrderStatus; paid: boolean; history: History[] };
type Maintenance = { id: string; name: string; asset: string; cents: number; budget: string; description: string; status: 'Solicitada' | 'Concluída' | 'Cancelada'; history: History[] };

@Component({ selector: 'app-infrastructure', imports: [FormsModule], templateUrl: './infrastructure.html', styleUrl: './infrastructure.css' })
export class Infrastructure {
  readonly statuses: OrderStatus[] = ['Enviado à Infraestrutura', 'Em cotação', 'Compra confirmada', 'Aguardando entrega', 'Recebido', 'Devolvido', 'Cancelado'];
  readonly orders = signal<Order[]>([]);
  readonly maintenances = signal<Maintenance[]>([]);
  readonly search = signal('');
  readonly filter = signal('');
  readonly form = signal<'order' | 'maintenance' | 'update' | 'maintenance-update' | null>(null);
  readonly selectedId = signal<string | null>(null);
  readonly error = signal('');
  readonly message = signal('');
  readonly filteredOrders = computed(() => {
    const term = this.search().trim().toLocaleLowerCase('pt-BR');
    return this.orders().filter(order => (!this.filter() || order.status === this.filter()) && (!term || [order.number, order.item, order.requester, order.costCenter].some(value => value.toLocaleLowerCase('pt-BR').includes(term))));
  });
  readonly openOrders = computed(() => this.orders().filter(order => !['Recebido', 'Cancelado'].includes(order.status)).length);
  readonly awaitingDelivery = computed(() => this.orders().filter(order => ['Compra confirmada', 'Aguardando entrega'].includes(order.status)).length);
  readonly receivedOrders = computed(() => this.orders().filter(order => order.status === 'Recebido').length);
  readonly openMaintenances = computed(() => this.maintenances().filter(item => item.status === 'Solicitada').length);
  readonly selectedOrder = computed(() => this.orders().find(item => item.id === this.selectedId()));
  readonly selectedMaintenance = computed(() => this.maintenances().find(item => item.id === this.selectedId()));
  orderDraft = { item: '', requester: '', quantity: 1 as number | null, value: null as number | null, costCenter: '', urgency: 'Normal', neededDate: '', reason: '', destination: '' };
  maintenanceDraft = { name: '', asset: '', value: null as number | null, budget: '', description: '' };
  updateDraft = { status: 'Em cotação' as OrderStatus | 'Registrar pagamento', note: '', supplier: '', destination: '' };
  maintenanceUpdateDraft = { status: 'Concluída' as 'Concluída' | 'Cancelada', note: '' };
  private nextOrder = 1;
  private nextMaintenance = 1;

  formatMoney(cents: number): string { return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  private toCents(value: number | null): number | null {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 1000000000) return null;
    const cents = Math.round(value * 100);
    return cents > 0 && Math.abs(value * 100 - cents) < 0.00001 ? cents : null;
  }
  private record(action: string, note: string): History { return { action, note, at: new Date().toLocaleString('pt-BR') }; }
  private clear() { this.error.set(''); this.message.set(''); }
  close() { this.form.set(null); this.selectedId.set(null); this.error.set(''); }
  newOrder() { this.clear(); this.orderDraft = { item: '', requester: '', quantity: 1, value: null, costCenter: '', urgency: 'Normal', neededDate: '', reason: '', destination: '' }; this.form.set('order'); }
  saveOrder() {
    const d = this.orderDraft; const cents = this.toCents(d.value);
    if (!d.item.trim() || !d.requester.trim() || !d.reason.trim()) { this.error.set('Preencha item, solicitante e justificativa.'); return; }
    if (d.quantity === null || !Number.isSafeInteger(d.quantity) || d.quantity < 1) { this.error.set('Informe uma quantidade inteira maior que zero.'); return; }
    if (cents === null) { this.error.set('Informe um valor estimado válido, maior que zero e com até duas casas decimais.'); return; }
    const n = this.nextOrder++;
    const order: Order = { id: `pedido-${n}`, number: String(n).padStart(3, '0'), item: d.item.trim(), requester: d.requester.trim(), quantity: d.quantity, cents, costCenter: d.costCenter.trim(), urgency: d.urgency, neededDate: d.neededDate, reason: d.reason.trim(), supplier: '', destination: d.destination.trim(), status: 'Enviado à Infraestrutura', paid: false, history: [this.record('Enviado à Infraestrutura', d.reason.trim())] };
    this.orders.update(items => [order, ...items]); this.close(); this.message.set('Pedido de demonstração registrado nesta sessão.');
  }
  newMaintenance() { this.clear(); this.maintenanceDraft = { name: '', asset: '', value: null, budget: '', description: '' }; this.form.set('maintenance'); }
  saveMaintenance() {
    const d = this.maintenanceDraft; const cents = this.toCents(d.value);
    if (!d.name.trim() || !d.description.trim()) { this.error.set('Preencha o objeto da manutenção e a descrição.'); return; }
    if (cents === null) { this.error.set('Informe um valor estimado válido, maior que zero e com até duas casas decimais.'); return; }
    const item: Maintenance = { id: `manutencao-${this.nextMaintenance++}`, name: d.name.trim(), asset: d.asset.trim(), cents, budget: d.budget.trim(), description: d.description.trim(), status: 'Solicitada', history: [this.record('Solicitada', d.description.trim())] };
    this.maintenances.update(items => [item, ...items]); this.close(); this.message.set('Manutenção de demonstração registrada nesta sessão.');
  }
  openOrder(order: Order) { this.clear(); this.selectedId.set(order.id); this.updateDraft = { status: order.status, note: '', supplier: order.supplier, destination: order.destination }; this.form.set('update'); }
  saveUpdate() {
    const order = this.selectedOrder(); const d = this.updateDraft; if (!order) return;
    const note = d.note.trim(); if (!note) { this.error.set('Informe a justificativa da atualização.'); return; }
    if (order.status === 'Cancelado') { this.error.set('Um pedido cancelado não pode ser atualizado.'); return; }
    const isPayment = d.status === 'Registrar pagamento';
    if (isPayment && (order.paid || !['Compra confirmada', 'Aguardando entrega', 'Recebido'].includes(order.status))) { this.error.set('Confirme a compra antes do pagamento; o pagamento só pode ser registrado uma vez.'); return; }
    if (!isPayment && d.status === 'Recebido' && !['Compra confirmada', 'Aguardando entrega', 'Recebido'].includes(order.status)) { this.error.set('Confirme a compra antes de registrar o recebimento.'); return; }
    if (!isPayment && order.status === 'Recebido' && d.status !== 'Recebido') { this.error.set('O recebimento já foi confirmado e não pode ser revertido nesta demonstração.'); return; }
    if (!isPayment && d.status === 'Cancelado' && order.paid) { this.error.set('Um pedido com pagamento registrado não pode ser cancelado automaticamente.'); return; }
    const status: OrderStatus = isPayment ? order.status : d.status as OrderStatus;
    this.orders.update(items => items.map(item => item.id === order.id ? { ...item, status, paid: item.paid || isPayment, supplier: d.supplier.trim(), destination: d.destination.trim(), history: [...item.history, this.record(isPayment ? 'Pagamento registrado (simulado)' : status, note)] } : item));
    this.close(); this.message.set(isPayment ? 'Pagamento simulado registrado; o recebimento permanece independente.' : 'Pedido atualizado nesta sessão.');
  }
  openMaintenanceUpdate(item: Maintenance) { this.clear(); this.selectedId.set(item.id); this.maintenanceUpdateDraft = { status: 'Concluída', note: '' }; this.form.set('maintenance-update'); }
  saveMaintenanceUpdate() {
    const item = this.selectedMaintenance(); const d = this.maintenanceUpdateDraft; if (!item || item.status !== 'Solicitada') return;
    if (!d.note.trim()) { this.error.set('Informe a justificativa da atualização.'); return; }
    this.maintenances.update(items => items.map(current => current.id === item.id ? { ...current, status: d.status, history: [...current.history, this.record(d.status, d.note.trim())] } : current));
    this.close(); this.message.set('Manutenção atualizada nesta sessão. Nenhum pagamento real foi registrado.');
  }
}
