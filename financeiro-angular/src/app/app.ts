import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

type Section = 'parametros' | 'perfis' | 'predefinicoes' | 'alertas' | 'backup';
interface Profile { id: string; shortName: string; fullName: string; email: string; role: string; }

@Component({ selector: 'app-root', imports: [FormsModule], templateUrl: './app.html' })
export class App {
  readonly menuOpen = signal(false);
  readonly settingsExpanded = signal(true);
  readonly section = signal<Section>('parametros');
  readonly message = signal('');
  readonly error = signal('');
  readonly sections: { id: Section; label: string }[] = [
    { id: 'parametros', label: 'Parâmetros do sistema' },
    { id: 'perfis', label: 'Perfis' },
    { id: 'predefinicoes', label: 'Predefinições' },
    { id: 'alertas', label: 'Alertas' },
    { id: 'backup', label: 'Backup e restauração' },
  ];
  compactActions = true;
  groupPlanning = true;
  defaultApprover = 'Gestora';
  info = 70;
  warning = 85;
  critical = 100;
  profiles: Profile[] = [
    { id: 'admin', shortName: 'Administrador', fullName: 'Administrador operacional', email: '', role: 'Operacional' },
    { id: 'gestor', shortName: 'Gestora', fullName: 'Gestora estratégica', email: '', role: 'Estratégica' },
    { id: 'infra', shortName: 'Infraestrutura', fullName: 'Equipe de infraestrutura', email: '', role: 'Compras e entregas' },
  ];

  select(section: Section) { this.section.set(section); this.message.set(''); this.error.set(''); this.menuOpen.set(false); }
  save() {
    this.error.set('');
    if (this.section() === 'alertas') {
      const values = [this.info, this.warning, this.critical];
      if (values.some(value => typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) || !(this.info < this.warning && this.warning < this.critical)) {
        this.message.set('');
        this.error.set('Informe percentuais entre 0 e 100 em ordem crescente: acompanhar, atenção e crítico.');
        return;
      }
    }
    if (this.section() === 'perfis' && this.profiles.some(profile => !profile.shortName.trim() || !profile.fullName.trim())) {
      this.message.set('');
      this.error.set('Preencha o nome curto e o nome completo de cada perfil.');
      return;
    }
    this.message.set('Alterações aplicadas nesta demonstração. Elas serão perdidas ao atualizar a página.');
  }
}
