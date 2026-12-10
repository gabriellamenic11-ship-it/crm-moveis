import type { Metadata } from "next";
import PaginaLegal from "@/components/PaginaLegal";
import { EMPRESA } from "@/lib/empresa";

export const metadata: Metadata = { title: "Política de privacidade · Lumi CRM" };

// Rascunho escrito para a LGPD e para a revisão do aplicativo na Meta. Revisar com um advogado antes de vender.
export default function Privacidade() {
  const { produto, razaoSocial, cnpj, email } = EMPRESA;
  return (
    <PaginaLegal titulo="Política de privacidade">
      <p>
        Esta política explica como o <strong>{produto}</strong>, oferecido por {razaoSocial} (CNPJ {cnpj}), trata dados pessoais,
        de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, “LGPD”).
      </p>

      <h2>1. Quem é responsável por cada dado</h2>
      <ul>
        <li>
          <strong>Dados das contas</strong> (nome e e-mail de donos de loja e vendedores): o {produto} é o <strong>controlador</strong>.
        </li>
        <li>
          <strong>Dados dos clientes das lojas</strong> (nome, telefone, mensagens, orçamentos e arquivos cadastrados ou recebidos pela loja):
          a <strong>loja é a controladora</strong>, e o {produto} atua como <strong>operador</strong>, tratando esses dados só para prestar o serviço à loja.
        </li>
      </ul>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li>Conta: nome, e-mail, senha (guardada de forma criptografada, sem que ninguém a veja) e função na loja (dono, gerente ou vendedor).</li>
        <li>Loja: nome, razão social, CNPJ, logo, catálogo de produtos e configurações.</li>
        <li>Clientes da loja: nome, telefone (WhatsApp), origem do contato, agência, observações, negócios, orçamentos e mensagens.</li>
        <li>Mensagens e arquivos trocados pelo WhatsApp, quando a loja conecta o WhatsApp pela API oficial da Meta.</li>
        <li>Dados técnicos: registros de acesso e cookies de sessão, usados só para manter o login e a segurança.</li>
      </ul>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Prestar o serviço de CRM: organizar clientes, funil de vendas, orçamentos, catálogo e conversas.</li>
        <li>Enviar e receber mensagens do WhatsApp em nome da loja, quando ela conectar o número.</li>
        <li>Enviar e-mails da conta (confirmação de cadastro, convite da equipe, troca de senha).</li>
        <li>Manter a segurança, evitar fraudes e cumprir obrigações legais.</li>
      </ul>
      <p>Não vendemos dados pessoais e não usamos os dados dos clientes das lojas para publicidade.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Só com os fornecedores necessários para o serviço funcionar, que tratam os dados conforme nossas instruções:</p>
      <ul>
        <li><strong>Supabase</strong>: banco de dados, login e armazenamento de arquivos.</li>
        <li><strong>Cloudflare</strong>: hospedagem do site e proteção contra ataques.</li>
        <li><strong>Meta (WhatsApp Business Platform)</strong>: envio e recebimento de mensagens, quando a loja conecta o WhatsApp.</li>
        <li><strong>Anthropic (Claude)</strong>: inteligência artificial da Assistente IA, só quando a loja liga a assistente. Recebe as mensagens da
          conversa e informações do catálogo para escrever a resposta; pelos termos comerciais da Anthropic, esses dados não são usados para treinar os modelos.</li>
      </ul>
      <p>
        Alguns desses fornecedores guardam dados em servidores fora do Brasil (por exemplo, nos Estados Unidos). Essas transferências
        seguem as garantias previstas na LGPD.
      </p>

      <h2>5. Dados recebidos da Meta (WhatsApp)</h2>
      <p>
        Quando a loja conecta o WhatsApp, recebemos da Meta as mensagens, arquivos, status de entrega e a informação do anúncio de origem,
        quando houver. Usamos esses dados apenas para mostrar as conversas à equipe da loja dentro do {produto}. A loja pode desconectar o
        WhatsApp a qualquer momento.
      </p>

      <h2>6. Isolamento entre lojas e segurança</h2>
      <p>
        Cada loja só vê os próprios dados: a separação é garantida no banco de dados. Usamos conexão criptografada (HTTPS), senhas
        criptografadas, pastas privadas para arquivos e acesso por papel (dono e vendedor).
      </p>

      <h2>7. Por quanto tempo guardamos</h2>
      <p>
        Enquanto a conta da loja estiver ativa. Depois do cancelamento, os dados podem ser exportados pela loja e são apagados em até 90 dias,
        exceto o que a lei exigir guardar por mais tempo.
      </p>

      <h2>8. Seus direitos</h2>
      <p>
        Pela LGPD, você pode pedir: confirmação e acesso aos dados, correção, anonimização ou exclusão, portabilidade, informação sobre
        compartilhamento e revogação do consentimento. Se você é cliente de uma loja que usa o {produto}, faça o pedido à própria loja; nós
        ajudamos a loja a atender.
      </p>

      <h2 id="exclusao">9. Como pedir a exclusão dos seus dados</h2>
      <p>
        Envie um e-mail para <strong>{email}</strong> com o assunto “Exclusão de dados”, informando o e-mail da conta ou o telefone
        cadastrado. Respondemos em até 15 dias, confirmando o que foi apagado.
      </p>

      <h2>10. Cookies</h2>
      <p>Usamos apenas cookies necessários para manter você conectado com segurança. Não usamos cookies de publicidade.</p>

      <h2>11. Contato e encarregado de dados</h2>
      <p>Dúvidas sobre esta política ou sobre seus dados: <strong>{email}</strong>.</p>

      <h2>12. Mudanças nesta política</h2>
      <p>Podemos atualizar esta política. A data da última atualização fica no topo da página, e mudanças importantes são avisadas no sistema.</p>
    </PaginaLegal>
  );
}
