import type { Disciplina } from './dados';
import { percentual, pontos } from './format';
import type { Tom } from './status';

// O que o aluno precisa saber primeiro: estou passando? quanto falta? Uma frase curta e um detalhe.
export type Meta = { tom: Tom; titulo: string; detalhe: string };

export function metaAprovacao(d: Disciplina): Meta {
  const soma = d.soma_nda ?? 0;
  switch (d.situacao) {
    case 'aprovado_direto':
      return {
        tom: 'verde', titulo: 'Aprovado direto',
        detalhe: `Parcial de ${pontos(soma)}; o mínimo para passar direto é ${pontos(d.soma_direta)}.${d.media_final !== null ? ` Resultado final ${pontos(d.media_final)}.` : ''}`,
      };
    case 'aprovado_ndf':
      return {
        tom: 'verde', titulo: 'Aprovado na NDF',
        detalhe: `Parcial ${pontos(soma)} mais NDF ${pontos(d.ndf ?? 0)} dá ${pontos(soma + (d.ndf ?? 0))}; o mínimo é ${pontos(d.total_min)}.`,
      };
    case 'apto_ndf':
      return {
        tom: 'amarelo', titulo: `Tire ${pontos(d.nota_necessaria_ndf ?? 0)} na NDF para passar`,
        detalhe: `Seu parcial é ${pontos(soma)}. Parcial mais NDF precisa chegar a ${pontos(d.total_min)}.`,
      };
    case 'reprovado_ndf':
      return {
        tom: 'vermelho', titulo: 'Reprovado na NDF',
        detalhe: `Parcial ${pontos(soma)} mais NDF ${pontos(d.ndf ?? 0)} dá ${pontos(soma + (d.ndf ?? 0))}; o mínimo era ${pontos(d.total_min)}.`,
      };
    case 'reprovado_nda':
      return {
        tom: 'vermelho', titulo: 'Reprovado',
        detalhe: `Parcial de ${pontos(soma)}; o mínimo para fazer a NDF era ${pontos(d.soma_min_ndf)}.`,
      };
    case 'reprovado_frequencia':
      return {
        tom: 'vermelho', titulo: 'Reprovado por faltas',
        detalhe: `Frequência de ${percentual(d.freq_pct)}; o mínimo é ${percentual(d.freq_minima)}.`,
      };
    case 'em_andamento': {
      if (d.nda1 === null) {
        return { tom: 'neutro', titulo: 'Aguardando as notas', detalhe: 'As notas da 1ª e da 2ª NDA ainda não foram lançadas.' };
      }
      const direto = d.soma_direta - d.nda1;
      const paraNdf = Math.max(0, d.soma_min_ndf - d.nda1);
      if (direto > d.nda_maximo) {
        return {
          tom: 'amarelo', titulo: 'Você só passa fazendo a NDF',
          detalhe: `Com a 1ª NDA em ${pontos(d.nda1)}, nem a nota máxima na 2ª NDA chega a ${pontos(d.soma_direta)}. Tire pelo menos ${pontos(paraNdf)} na 2ª NDA para poder fazer a NDF.`,
        };
      }
      return {
        tom: 'neutro', titulo: `Tire ${pontos(direto)} na 2ª NDA para passar direto`,
        detalhe: paraNdf > 0
          ? `Com pelo menos ${pontos(paraNdf)} você ainda faz a NDF. A 1ª NDA ficou em ${pontos(d.nda1)}.`
          : `A 1ª NDA ficou em ${pontos(d.nda1)}, e você já garante a vaga na NDF.`,
      };
    }
    case 'sem_nota_propria':
      return { tom: 'neutro', titulo: 'Sem nota própria', detalhe: 'Os pontos do projeto entram em cada disciplina. Aqui vale só a frequência.' };
    default:
      return { tom: 'neutro', titulo: 'Regra em definição', detalhe: 'A regra de avaliação deste semestre ainda será cadastrada.' };
  }
}
