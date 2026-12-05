import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Infrastructure } from './infrastructure/infrastructure';
import { Operations } from './operations/operations';
import { Donations } from './donations/donations';
import { Financial } from './financial/financial';

type CrudSection = 'parametros' | 'perfis' | 'predefinicoes' | 'alertas';
type OperationsPage = 'aquisicoes' | 'compras' | 'estoque';
type FinancialPage = 'inicio' | 'orcamento' | 'despesa' | 'lancamentos' | 'planejamento' | 'agenda' | 'aprovacoes' | 'pendencias' | 'documentos';
type Section = FinancialPage | CrudSection | 'backup' | 'relatorios' | 'infraestrutura' | 'doacoes' | OperationsPage;
type Field = { key: string; label: string; type?: 'text' | 'email' | 'number'; required?: boolean; placeholder?: string; help?: string };
type Entry = { id: string; values: Record<string, string> };
type Contact = { id: string; name: string; email: string; profileId: string };
type DonationRules = { maxPerYear: number; minMonths: number; channel: string };
type SectionConfig = { label: string; singular: string; description: string; eyebrow: string; symbol: string; fields: Field[]; note: string };

@Component({ selector: 'app-root', imports: [FormsModule, Infrastructure, Operations, Donations, Financial], templateUrl: './app.html' })
export class App {
  readonly menuOpen = signal(false);
  readonly settingsExpanded = signal(true);
  readonly reportsExpanded = signal(true);
  readonly infrastructureExpanded = signal(true);
  readonly operationsExpanded = signal(true);
  readonly financialExpanded = signal(true);
  readonly financialPage = signal<FinancialPage>('inicio');
  readonly operationsPage = signal<OperationsPage>('aquisicoes');
  readonly section = signal<Section>('parametros');
  readonly message = signal('');
  readonly error = signal('');
  readonly sections: { id: CrudSection | 'backup'; label: string }[] = [
    { id: 'parametros', label: 'Parâmetros do sistema' },
    { id: 'perfis', label: 'Perfis' },
    { id: 'predefinicoes', label: 'Predefinições' },
    { id: 'alertas', label: 'Alertas' },
    { id: 'backup', label: 'Backup e restauração' },
  ];
  readonly reports = [
    { category: 'Orçamento', title: 'Consulta orçamentária', description: 'Itens, aprovado, realizado, comprometido e saldo.' },
    { category: 'Lançamentos', title: 'Execução mensal', description: 'Histórico, fornecedor, documento, origem e valores por período.' },
    { category: 'Planejamento', title: 'Planejamento anual', description: 'Base, regra, proposta, aprovação e orçamento vigente.' },
    { category: 'Doações', title: 'Apoios comunitários', description: 'Beneficiários, finalidade, valores e situação.' },
    { category: 'Estoque', title: 'Posição atual de estoque', description: 'Quantidade atual, mínimo, alvo e sugestão de compra.' },
  ];
  readonly configs: Record<CrudSection, SectionConfig> = {
    parametros: { label: 'Parâmetros do sistema', singular: 'parâmetro', eyebrow: 'CONFIGURAÇÕES GERAIS', symbol: '⚙', description: 'Organize os parâmetros que poderão orientar a experiência do sistema.', note: 'Os registros são exemplos e ainda não alteram o funcionamento dos módulos.', fields: [
      { key: 'name', label: 'Nome do parâmetro', required: true, placeholder: 'Ex.: Exibir ações principais' },
      { key: 'value', label: 'Valor', required: true, placeholder: 'Ex.: Sim' },
      { key: 'description', label: 'Descrição', placeholder: 'Explique a finalidade do parâmetro' },
    ] },
    perfis: { label: 'Perfis', singular: 'perfil', eyebrow: 'USUÁRIOS E PERFIS', symbol: '♙', description: 'Cadastre e organize as identificações dos perfis.', note: 'Os perfis são exemplos e ainda não concedem acesso ou permissões reais.', fields: [
      { key: 'name', label: 'Nome curto', required: true, placeholder: 'Ex.: Administrador' },
      { key: 'fullName', label: 'Nome completo', required: true, placeholder: 'Ex.: Administrador operacional' },
      { key: 'email', label: 'E-mail padrão', type: 'email', placeholder: 'nome@empresa.com.br' },
      { key: 'role', label: 'Função / título', placeholder: 'Ex.: Operacional' },
    ] },
    predefinicoes: { label: 'Predefinições', singular: 'predefinição', eyebrow: 'PREFERÊNCIAS', symbol: '☷', description: 'Cadastre valores iniciais para as futuras jornadas do sistema.', note: 'As predefinições não estão conectadas a fluxos ou permissões reais.', fields: [
      { key: 'name', label: 'Nome da predefinição', required: true, placeholder: 'Ex.: Aprovador padrão' },
      { key: 'value', label: 'Valor padrão', required: true, placeholder: 'Ex.: Gestora' },
      { key: 'description', label: 'Descrição', placeholder: 'Explique quando o valor será usado' },
    ] },
    alertas: { label: 'Alertas', singular: 'alerta', eyebrow: 'ACOMPANHAMENTO', symbol: '!', description: 'Cadastre os limites de referência para acompanhar a execução.', note: 'Os alertas são registros de demonstração. Nenhuma notificação real será enviada.', fields: [
      { key: 'name', label: 'Nome do alerta', required: true, placeholder: 'Ex.: Atenção' },
      { key: 'threshold', label: 'Limite (%)', type: 'number', required: true, help: 'Informe um valor entre 0 e 100.' },
      { key: 'description', label: 'Descrição', placeholder: 'Descreva o que precisa de atenção' },
    ] },
  };
  readonly entries = signal<Record<CrudSection, Entry[]>>({
    parametros: [
      { id: 'param-1', values: { name: 'Exibir somente as ações principais', value: 'Sim', description: 'Organiza as ações menos frequentes.' } },
      { id: 'param-2', values: { name: 'Agrupar planejamento por categoria', value: 'Sim', description: 'Mantém itens relacionados organizados em grupos.' } },
    ],
    perfis: [
      { id: 'admin', values: { name: 'Administrador', fullName: 'Administrador operacional', email: '', role: 'Operacional' } },
      { id: 'gestor', values: { name: 'Gestora', fullName: 'Gestora estratégica', email: '', role: 'Estratégica' } },
      { id: 'infra', values: { name: 'Infraestrutura', fullName: 'Equipe de infraestrutura', email: '', role: 'Compras e entregas' } },
    ],
    predefinicoes: [{ id: 'default-1', values: { name: 'Aprovador padrão', value: 'Gestora', description: 'Referência para o fluxo de aprovação.' } }],
    alertas: [
      { id: 'alert-1', values: { name: 'Acompanhar', threshold: '70', description: 'Primeiro nível de acompanhamento.' } },
      { id: 'alert-2', values: { name: 'Atenção', threshold: '85', description: 'Execução próxima do limite.' } },
      { id: 'alert-3', values: { name: 'Crítico', threshold: '100', description: 'Limite para sinalização crítica.' } },
    ],
  });
  readonly isFinancial = computed(() => ['inicio', 'orcamento', 'despesa', 'lancamentos', 'planejamento', 'agenda', 'aprovacoes', 'pendencias', 'documentos'].includes(this.section()));
  readonly isOperations = computed(() => ['aquisicoes', 'compras', 'estoque'].includes(this.section()));
  readonly currentSection = computed<CrudSection | null>(() => this.section() === 'backup' || this.section() === 'relatorios' || this.section() === 'infraestrutura' || this.section() === 'doacoes' || this.isOperations() || this.isFinancial() ? null : this.section() as CrudSection);
  readonly currentConfig = computed(() => { const section = this.currentSection(); return section ? this.configs[section] : null; });
  readonly currentEntries = computed(() => { const section = this.currentSection(); return section ? this.entries()[section] : []; });
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly contacts = signal<Contact[]>([]);
  readonly contactFormOpen = signal(false);
  readonly contactEditingId = signal<string | null>(null);
  readonly contactError = signal('');
  readonly contactMessage = signal('');
  contactDraft = { name: '', email: '', profileId: '' };
  readonly donationRules = signal<DonationRules | null>({ maxPerYear: 2, minMonths: 5, channel: '' });
  readonly donationFormOpen = signal(false);
  readonly donationError = signal('');
  readonly donationMessage = signal('');
  donationDraft: { maxPerYear: number | null; minMonths: number | null; channel: string } = { maxPerYear: 2, minMonths: 5, channel: '' };
  draft: Record<string, string | number | null> = {};
  private nextId = 1;
  private nextContactId = 1;

  select(section: Section) { if (['inicio','orcamento','despesa','lancamentos','planejamento','agenda','aprovacoes','pendencias','documentos'].includes(section)) this.financialPage.set(section as FinancialPage); if (section === 'aquisicoes' || section === 'compras' || section === 'estoque') this.operationsPage.set(section); this.section.set(section); this.formOpen.set(false); this.editingId.set(null); this.contactFormOpen.set(false); this.contactEditingId.set(null); this.contactError.set(''); this.contactMessage.set(''); this.donationFormOpen.set(false); this.donationError.set(''); this.donationMessage.set(''); this.message.set(''); this.error.set(''); this.menuOpen.set(false); }
  selectFinancial(section: string) { if (['inicio','orcamento','despesa','lancamentos','planejamento','agenda','aprovacoes','pendencias','documentos'].includes(section)) this.select(section as FinancialPage); }
  beginCreate() { this.draft = {}; this.editingId.set(null); this.formOpen.set(true); this.clearFeedback(); }
  beginEdit(entry: Entry) { this.draft = { ...entry.values }; this.editingId.set(entry.id); this.formOpen.set(true); this.clearFeedback(); }
  cancel() { this.formOpen.set(false); this.editingId.set(null); this.clearFeedback(); }
  clearFeedback() { this.message.set(''); this.error.set(''); }
  display(entry: Entry, field: Field): string { const value = entry.values[field.key]; return value ? (field.key === 'threshold' ? value + '%' : value) : '—'; }
  save() {
    const section = this.currentSection(); const config = this.currentConfig();
    if (!section || !config) return;
    const values: Record<string, string> = {};
    for (const field of config.fields) values[field.key] = String(this.draft[field.key] ?? '').trim();
    const missing = config.fields.find(field => field.required && !values[field.key]);
    if (missing) { this.error.set('Preencha o campo “' + missing.label + '”.'); return; }
    if (section === 'perfis' && values['email'] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values['email'])) { this.error.set('Informe um e-mail válido.'); return; }
    if (section === 'alertas' && (!Number.isFinite(Number(values['threshold'])) || Number(values['threshold']) < 0 || Number(values['threshold']) > 100)) { this.error.set('Informe um limite entre 0 e 100%.'); return; }
    const editing = this.editingId();
    const duplicate = this.entries()[section].some(entry => entry.id !== editing && entry.values['name'].toLocaleLowerCase('pt-BR') === values['name'].toLocaleLowerCase('pt-BR'));
    if (duplicate) { this.error.set('Já existe um registro com esse nome nesta seção.'); return; }
    const updated = editing
      ? this.entries()[section].map(entry => entry.id === editing ? { ...entry, values } : entry)
      : [...this.entries()[section], { id: 'demo-' + this.nextId++, values }];
    this.entries.update(all => ({ ...all, [section]: updated }));
    this.formOpen.set(false); this.editingId.set(null); this.error.set('');
    this.message.set(editing ? 'Alteração salva nesta sessão.' : 'Registro criado nesta sessão.');
  }
  remove(entry: Entry) {
    const section = this.currentSection(); const config = this.currentConfig();
    if (!section || !config) return;
    const linked = section === 'perfis' && this.contacts().some(contact => contact.profileId === entry.id);
    const warning = linked ? ' Os contatos vinculados ficarão sem perfil.' : '';
    if (!window.confirm('Excluir ' + config.singular + ' “' + entry.values['name'] + '” desta demonstração?' + warning)) return;
    this.entries.update(all => ({ ...all, [section]: all[section].filter(item => item.id !== entry.id) }));
    if (linked) this.contacts.update(items => items.map(contact => contact.profileId === entry.id ? { ...contact, profileId: '' } : contact));
    if (this.editingId() === entry.id) { this.formOpen.set(false); this.editingId.set(null); }
    this.error.set(''); this.message.set('Registro excluído nesta sessão.');
  }
  profileName(profileId: string): string {
    return this.entries().perfis.find(profile => profile.id === profileId)?.values['name'] || 'Sem vínculo';
  }
  beginContact(contact?: Contact) {
    this.contactDraft = contact ? { name: contact.name, email: contact.email, profileId: contact.profileId } : { name: '', email: '', profileId: '' };
    this.contactEditingId.set(contact?.id ?? null);
    this.contactFormOpen.set(true); this.contactError.set(''); this.contactMessage.set('');
  }
  cancelContact() { this.contactFormOpen.set(false); this.contactEditingId.set(null); this.contactError.set(''); }
  saveContact() {
    const name = this.contactDraft.name.trim(); const email = this.contactDraft.email.trim(); const profileId = this.contactDraft.profileId;
    if (!name || !email) { this.contactError.set('Preencha o nome e o e-mail do contato.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.contactError.set('Informe um e-mail válido.'); return; }
    if (profileId && !this.entries().perfis.some(profile => profile.id === profileId)) { this.contactError.set('Selecione um perfil disponível.'); return; }
    const editing = this.contactEditingId();
    const contact = { id: editing ?? 'contact-' + this.nextContactId++, name, email, profileId };
    this.contacts.update(items => editing ? items.map(item => item.id === editing ? contact : item) : [...items, contact]);
    this.contactFormOpen.set(false); this.contactEditingId.set(null); this.contactError.set('');
    this.contactMessage.set(editing ? 'Contato atualizado nesta sessão.' : 'Contato adicionado nesta sessão.');
  }
  removeContact(contact: Contact) {
    if (!window.confirm('Excluir o contato “' + contact.name + '” desta demonstração?')) return;
    this.contacts.update(items => items.filter(item => item.id !== contact.id));
    if (this.contactEditingId() === contact.id) this.cancelContact();
    this.contactError.set(''); this.contactMessage.set('Contato excluído nesta sessão.');
  }
  beginDonationRules() {
    const rules = this.donationRules();
    this.donationDraft = rules ? { ...rules } : { maxPerYear: 2, minMonths: 5, channel: '' };
    this.donationError.set(''); this.donationMessage.set(''); this.donationFormOpen.set(true);
  }
  cancelDonationRules() { this.donationFormOpen.set(false); this.donationError.set(''); }
  saveDonationRules() {
    const { maxPerYear, minMonths } = this.donationDraft;
    const channel = this.donationDraft.channel.trim();
    if (maxPerYear === null || !Number.isSafeInteger(maxPerYear) || maxPerYear < 1) { this.donationError.set('Informe um máximo de pedidos por ano inteiro e maior que zero.'); return; }
    if (minMonths === null || !Number.isSafeInteger(minMonths) || minMonths < 0) { this.donationError.set('Informe um intervalo mínimo em meses inteiro e igual ou maior que zero.'); return; }
    if (channel && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(channel)) { this.donationError.set('Informe um e-mail válido para o canal de solicitação.'); return; }
    this.donationRules.set({ maxPerYear, minMonths, channel }); this.donationFormOpen.set(false); this.donationError.set('');
    this.donationMessage.set('Regras de doação salvas nesta sessão.');
  }
  removeDonationRules() {
    if (!window.confirm('Excluir as regras de doação desta demonstração?')) return;
    this.donationRules.set(null); this.donationFormOpen.set(false); this.donationError.set('');
    this.donationMessage.set('Regras de doação excluídas nesta sessão.');
  }
}
