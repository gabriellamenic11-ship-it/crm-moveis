import type { Metadata } from "next";
import Link from "next/link";
import PaginaLegal from "@/components/PaginaLegal";
import { EMPRESA } from "@/lib/empresa";

export const metadata: Metadata = { title: "Termos de uso · Lumi CRM" };

// Rascunho dos Termos de uso. Revisar com um advogado antes de vender.
export default function Termos() {
  const { produto, razaoSocial, cnpj, email, cidadeUf } = EMPRESA;
  return (
    <PaginaLegal titulo="Termos de uso">
      <p>
        Estes termos regem o uso do <strong>{produto}</strong>, oferecido por {razaoSocial} (CNPJ {cnpj}). Ao criar uma conta ou usar o
        sistema, a loja e os seus usuários concordam com estes termos e com a <Link href="/privacidade" className="text-azul">Política de privacidade</Link>.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O {produto} é um sistema online para lojas organizarem clientes, funil de vendas, orçamentos, catálogo e conversas, com integração
        opcional ao WhatsApp pela API oficial da Meta.
      </p>

      <h2>2. Conta e equipe</h2>
      <ul>
        <li>O dono da loja cria a conta e convida a equipe. Cada pessoa usa o próprio login e é responsável por guardar a senha.</li>
        <li>O dono define as permissões dos vendedores e responde pelo uso feito pela sua equipe.</li>
        <li>As informações cadastradas devem ser verdadeiras.</li>
      </ul>

      <h2>3. Responsabilidades da loja</h2>
      <ul>
        <li>Ter base legal (por exemplo, o pedido ou o consentimento do cliente) para cadastrar e contatar seus clientes.</li>
        <li>Não usar o sistema para spam, envio em massa sem autorização, conteúdo ilegal ou enganoso.</li>
        <li>Cumprir as políticas do WhatsApp e da Meta ao usar a integração.</li>
        <li>Conferir preços, descontos e condições antes de enviar orçamentos aos clientes.</li>
      </ul>

      <h2>4. WhatsApp</h2>
      <ul>
        <li>A integração depende da Meta: a aprovação, as regras (como a janela de 24 horas) e a disponibilidade são definidas por ela.</li>
        <li>As mensagens cobradas pela Meta (mensagens modelo) são pagas pela loja diretamente à Meta, pela forma de pagamento da conta da loja.</li>
        <li>Não respondemos por bloqueios ou limitações aplicados pela Meta por uso fora das políticas dela.</li>
      </ul>

      <h2>5. Planos e pagamento</h2>
      <p>
        O valor, a forma de pagamento e o período de cada plano são informados na contratação. A falta de pagamento pode suspender o acesso,
        com aviso prévio. [Condições comerciais a definir.]
      </p>

      <h2>6. Disponibilidade</h2>
      <p>
        Trabalhamos para manter o sistema disponível e seguro, mas podem ocorrer interrupções para manutenção ou por falhas de fornecedores.
        Avisamos com antecedência sempre que possível.
      </p>

      <h2>7. Dados e cancelamento</h2>
      <ul>
        <li>Os dados dos clientes cadastrados pertencem à loja.</li>
        <li>A loja pode cancelar quando quiser e exportar os contatos antes. Após o cancelamento, os dados são apagados em até 90 dias.</li>
      </ul>

      <h2>8. Limitação de responsabilidade</h2>
      <p>
        O {produto} é uma ferramenta de apoio. Não respondemos por vendas perdidas, decisões comerciais da loja ou conteúdo enviado pelos
        usuários. Nossa responsabilidade, quando houver, fica limitada ao valor pago pela loja nos últimos 12 meses.
      </p>

      <h2>9. Mudanças nos termos</h2>
      <p>Podemos atualizar estes termos, com aviso no sistema. Continuar usando o {produto} depois do aviso significa concordar com a nova versão.</p>

      <h2>10. Contato e foro</h2>
      <p>
        Dúvidas: <strong>{email}</strong>. Fica eleito o foro da comarca de {cidadeUf} para resolver questões sobre estes termos,
        respeitados os direitos do consumidor quando aplicáveis.
      </p>
    </PaginaLegal>
  );
}
