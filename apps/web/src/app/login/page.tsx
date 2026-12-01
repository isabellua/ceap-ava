import { FaixaVerde, Aviso } from '@/components/ui';
import { FormLogin } from './FormLogin';

export const metadata = { title: 'Entrar | Portal do aluno CEAP' };

export default function Login() {
  return (
    <main className="min-h-[100dvh] lg:grid lg:grid-cols-[1.1fr_1fr]">
      <section className="arcos sobre-azul relative flex min-h-[320px] flex-col justify-between gap-12 px-6 pb-16 pt-8 text-branco sm:px-12 lg:min-h-[100dvh] lg:px-20 lg:pt-14">
        <div className="inline-flex w-fit rounded-ceap bg-branco p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.png" alt="CEAP, Centro de Ensino Superior do Amapá" width={200} height={105} />
        </div>
        <div className="flex flex-col gap-2">
          <p className="t-d3 m-0">Portal do</p>
          <h1 className="t-d1 m-0 text-amarelo">Aluno</h1>
          <p className="t-t1 m-0 mt-4 max-w-[40ch]">Notas, frequência, horário, mensalidades e solicitações no mesmo lugar.</p>
        </div>
        <FaixaVerde />
      </section>

      <section className="flex items-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="flex w-full max-w-[460px] flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h2 className="t-d3 m-0 text-royal">Entrar</h2>
            <p className="t-t2 m-0 text-tinta-2">Use o e-mail e a senha do seu cadastro.</p>
          </div>
          <FormLogin />
          <Aviso titulo="Ambiente de demonstração">
            Os dados deste portal são fictícios. Para acessar os seus dados reais, procure a secretaria.
          </Aviso>
        </div>
      </section>
    </main>
  );
}
