# Roteiro de testes

Faça depois de colocar o app no ar (README, "Como colocar no ar"). Leva uns 20 minutos. Use o
celular, que é onde o app vai ser usado. Marque cada item; se algo não sair como descrito, anote o
número do passo e o que apareceu na tela.

## 1. Entrada e segurança

- [ ] **1.1** Abra o endereço do app. Aparece a tela verde com o logo e "Bem-vindo de volta".
- [ ] **1.2** Entre com uma senha errada. Aparece "E-mail ou senha incorretos.".
- [ ] **1.3** Entre com a senha certa. Abre o **Painel**.
- [ ] **1.4** Toque no ícone de sair (canto superior direito). Volta para o login.
- [ ] **1.5** Numa janela anônima do navegador, abra `seu-endereco/clientes`. Você é mandado para o
      login, sem ver nenhum dado.

## 2. Configurações

- [ ] **2.1** Toque na engrenagem. Preencha cidade (`Salvador - BA`), nome completo e CPF do
      responsável, tipo **Celular** e a sua chave PIX (o celular com DDD, só os números). Deixe o
      **CNPJ da empresa** vazio por enquanto. Toque em **Salvar configurações**.
- [ ] **2.2** Aparece "Configurações salvas." e a chave aparece formatada, como `(71) 9xxxx-xxxx`.
- [ ] **2.3** Digite um CPF errado e salve. O campo fica vermelho com "CPF ou CNPJ inválido." e o
      resto do que você digitou continua lá. Corrija e salve de novo.
- [ ] **2.3b** Em **Atraso e cobrança**, o campo **Juros por dia de atraso (%)** vem com `1`. Digite
      `11` e salve: aparece "Juros por dia de atraso: digite um número de 0 a 10." Volte para `1` e salve.
- [ ] **2.4** Digite `11.222.333/0001-80` no **CNPJ da empresa** e salve. O campo fica vermelho com
      "CNPJ inválido. Confira os 14 números." Apague o CNPJ e salve de novo (ele é opcional).

## 3. Calculadora

- [ ] **3.1** Abra **Calculadora**. A primeira tela mostra **6x de R$ 344,31** (R$ 1.500 a 9,99%).
- [ ] **3.2** Troque para valor `1.000`, taxa `10`, parcelas `6`. Mostra **6x de R$ 229,61**.
- [ ] **3.3** Toque em **SAC** e depois em **Juros simples**. Os valores digitados continuam.
- [ ] **3.4** Aba **Atraso**: já vem `250,00`, `10` dias e juros ao dia `1` (das Configurações). Mostra
      **R$ 275,00** (parcela R$ 250,00 + juros R$ 25,00). Com `100` dias mostra **R$ 500,00** (sem
      teto); com juros ao dia `0,5` e `10` dias, **R$ 262,50**.
- [ ] **3.5** Aba **Descobrir taxa**: `1.500,00`, parcela `344,00`, `6`. Mostra **9,96% ao mês**.

## 4. Dados de exemplo (opcional, mas ajuda a ver tudo funcionando)

- [ ] **4.1** No Supabase, rode `supabase/seed.sql` no SQL Editor.
- [ ] **4.2** O **Painel** mostra carteira, atrasos, gráficos e "33 de 150" contratos.
- [ ] **4.3** A **Cobrança** mostra promessas, atrasadas, que vencem hoje e próximos 7 dias.

## 5. Cliente e empréstimo

- [ ] **5.1** **Clientes → Novo**. Cadastre um cliente de teste com **o seu próprio WhatsApp** (para
      receber a mensagem de teste no passo 7) e CPF `529.982.247-25`. Marque a autorização.
- [ ] **5.2** Na ficha, toque em **Empréstimo**. Valor `1.500,00`, taxa `9,99`, `6` parcelas.
      Toque em **Revisar empréstimo**: aparece o resumo com as 6 datas.
- [ ] **5.3** **Confirmar e salvar**. Abre o empréstimo com 6 parcelas "A vencer".
- [ ] **5.4** **Abrir PDF**: o contrato abre com os dados da empresa, os do cliente, o valor por
      extenso e a tabela de parcelas. O CREDOR é a MC Créditos, "inscrita no CNPJ sob o nº" seguido
      de uma linha em branco para escrever à mão, "neste ato representada por" você. A assinatura
      do CREDOR é da MC Créditos e também tem a linha no lugar do CNPJ. (Peça para um advogado
      revisar o texto antes de usar de verdade.)
- [ ] **5.4b** Em **Configurações**, preencha o **CNPJ da empresa** (o CNPJ de verdade) e salve: ele
      aparece formatado, como `00.000.000/0000-00`. Abra o PDF de novo: o CNPJ aparece no lugar da
      linha em branco, no texto e na assinatura.
- [ ] **5.5** **Guardar cópia**: o contrato aparece em **Documentos** e abre ao tocar.

## 6. Pagamentos

- [ ] **6.1** **Receber 1ª**. Tire uma foto qualquer como comprovante e registre. A parcela fica
      "Paga" e o pagamento aparece com o link **Comprovante**, que abre a foto.
- [ ] **6.2** No pagamento, toque em **Estornar**, escreva um motivo e confirme. A parcela volta a
      ficar em aberto e o pagamento aparece riscado.
- [ ] **6.3** Receba a 1ª de novo, mas com um valor menor (ex.: `100,00`). Aparece "Pagamento parcial
      registrado" e a parcela mostra quanto já foi pago.
- [ ] **6.4** **Quitar tudo**: mostra o desconto dos juros futuros. Confirme. O empréstimo fica
      "Quitado".

## 7. Cobrança

- [ ] **7.1** Crie outro empréstimo para o cliente de teste com o 1º vencimento **hoje**.
- [ ] **7.2** Em **Cobrança**, ele aparece em "Vencem hoje". Toque em **WhatsApp**: abre a conversa
      com o seu número e a mensagem pronta com nome, valor e chave PIX.
- [ ] **7.3** Toque em **Chave PIX**: aparece "Chave PIX copiada". Cole em algum lugar para conferir.
- [ ] **7.4** Toque em **Contato**, escolha "Prometeu pagar", uma data e salve. Na ficha do cliente,
      o contato aparece em "Contatos de cobrança".
- [ ] **7.5** Em Configurações, mude o horário de cobrança para um intervalo que já passou hoje.
      Na Cobrança, os botões de WhatsApp ficam "Fora do horário". Volte o horário para 08:00 às 20:00.
- [ ] **7.6** **Configurações → Mensagens de cobrança**: mude um texto e veja a prévia mudar.
- [ ] **7.7** Se houver atrasados com endereço, **Visitas do dia** abre a rota no Google Maps. O valor de
      cada cliente já vem com os juros de atraso, e embaixo aparece "parcela R$ … + juros R$ …".
- [ ] **7.8** Juros de atraso (1% ao dia, sem multa): no empréstimo de teste, toque em **Mudar
      vencimento**, ponha a 2ª parcela 10 dias atrás e salve. O empréstimo mostra "1 parcela atrasada,
      somando R$ X com juros de atraso" e, na parcela, o valor com juros e a linha "parcela R$ … +
      juros R$ … · 10 dias" (10% a mais). Na **Cobrança** ela aparece com o mesmo valor; a mensagem do
      WhatsApp para atraso usa o valor com juros. Em **Receber**, o valor sugerido é o com juros,
      com "Juros de atraso (1% ao dia × 10 dias)". Marque **Dispensar os juros de atraso**: o valor
      volta ao da parcela. Volte o vencimento depois, se quiser.
- [ ] **7.9** Baixa rápida na Cobrança: com a 2ª parcela atrasada (item 7.8), o cartão mostra
      **Recebi com juros** (valor com juros, igual ao do cartão) e **Recebi sem juros** (só a parcela).
      Toque em **Recebi sem juros**: a confirmação mostra o cliente, "2ª de N", o valor da parcela e
      "juros de R$ … dispensados", com PIX e a data de hoje já marcados. **Cancelar** (ou Esc) fecha sem
      gravar. Abra de novo, escolha **Dinheiro** e **Confirmar pagamento**: aparece "Pagamento de R$ …
      registrado (…, 2ª parcela)" e o cartão some da Cobrança. No empréstimo, a parcela está paga e o
      pagamento não tem juros de atraso. Uma parcela que vence hoje tem um só botão, **Recebi**. Para
      conferir a trava: abra a confirmação de uma parcela, pague a mesma parcela por **Receber** em
      outra aba e só então confirme; o app diz "Esta parcela já está paga ou cancelada" e não grava nada.

## 8. Renegociação

- [ ] **8.1** No empréstimo do passo 7, toque em **Renegociar**. O topo mostra **Quanto falta** (a
      soma do que falta das parcelas em aberto) e quantas parcelas faltam. Se houver parcela
      atrasada, aparecem os juros de atraso (1% ao dia) e a caixa **Somar os juros de atraso**
      (desmarcada).
- [ ] **8.2** Em **Dinheiro novo para o cliente** digite `500,00`: o **Valor do novo contrato** passa a
      ser o que falta + R$ 500,00. Em **Parcelas novas**, digite um valor de parcela pequeno demais
      (ex.: `10,00`): aparece "A parcela não fecha…". Corrija para um valor que feche e veja a taxa.
- [ ] **8.3** **Revisar renegociação**: confira quanto faltava, o dinheiro novo, o valor do novo
      contrato, as parcelas e a taxa, e **O cliente recebe agora: R$ 500,00**. Confirme. Abre o
      empréstimo novo com "Renegociação de contrato de …: saldo anterior … + dinheiro novo R$ 500,00";
      o antigo fica "Renegociado", com as parcelas em aberto canceladas, e os dois têm link um para
      o outro.
- [ ] **8.4** No empréstimo novo, **Abrir PDF**: a cláusula 1 diz que o contrato substitui o anterior e
      que o valor é o saldo anterior somado aos R$ 500,00 entregues.
- [ ] **8.5** Em **Vendas**, abra o mês de hoje: a renegociação aparece com a etiqueta
      **Renegociação** e conta só os R$ 500,00 de dinheiro novo.

## 8a. Mudar vencimento

- [ ] **8a.1** Num empréstimo ativo com parcelas em aberto, toque em **Mudar vencimento**. A
      **Parcela** já vem com a primeira em aberto.
- [ ] **8a.2** Em **Nova data de vencimento** escolha 10 dias depois da data atual, com **Mudar também
      as parcelas seguintes** marcada. **O que muda** lista a parcela e todas as seguintes em aberto,
      cada uma com a data antiga riscada e a nova, no mesmo dia de cada mês.
- [ ] **8a.3** Desmarque **Mudar também as parcelas seguintes** e escolha uma data depois da parcela
      seguinte: aparece o erro "… ficaria depois da …ª". Escolha uma data antes da seguinte: só uma
      parcela aparece em **O que muda**.
- [ ] **8a.4** Escolha uma data antes da liberação: aparece "A nova data não pode ser antes da
      liberação".
- [ ] **8a.5** Volte para a opção marcada, escreva um motivo, toque em **Mudar vencimento** e em
      **Confirmar novas datas**. No empréstimo: aviso "Vencimento alterado", as parcelas com as datas
      novas e os mesmos valores, e nas **Observações** a linha "Vencimento alterado em …".
- [ ] **8a.6** **Abrir PDF** do contrato: a tabela de parcelas mostra as datas novas. Em
      **Configurações → Histórico de alterações** aparece "Mudou o vencimento da parcela …".

## 8b. Contratos de antes do app

- [ ] **8b.1** **Empréstimos → Novo**: valor `1.500,00`, toque em **Sei o valor da parcela** e digite
      `344,00`, `6` parcelas. Data da liberação e 1º vencimento uns 3 meses atrás. Marque **Este
      empréstimo começou antes do app** e coloque `2` parcelas já pagas.
- [ ] **8b.2** Na revisão, as parcelas são de **R$ 344,00**, a taxa aparece como **9,96%** e as duas
      primeiras estão marcadas **Paga**. Confirme: o empréstimo abre com 2 parcelas pagas.
- [ ] **8b.3** **Empréstimos → Importar contratos de antes do app → Baixar planilha modelo**. Preencha
      duas linhas (um cliente de teste novo e um com erro, ex.: valor `mil`) e envie.
- [ ] **8b.4** A conferência mostra uma linha **Pronto** e a outra **Com erro**, dizendo o que corrigir.
      Toque em **Importar 1 contrato**: aparece "1 contrato importado".
- [ ] **8b.5** Envie a mesma planilha de novo e importe: aparece "já estavam no app e não foram
      duplicados".

## 8c. Quitar com perdão de juros

- [ ] **8c.1** Crie um empréstimo de teste de `1.000,00` em `6` parcelas de `250,00` e dê baixa nas
      duas primeiras (R$ 500,00).
- [ ] **8c.2** No empréstimo, abaixo dos botões, toque em **Mais opções**: aparece a explicação e o
      botão **Quitar com perdão de juros**. Sem abrir **Mais opções**, o botão não aparece.
- [ ] **8c.3** A tela mostra **Sugerido para receber agora: R$ 500,00** (emprestado R$ 1.000,00 − já
      pago R$ 500,00), **Em aberto nas parcelas: R$ 1.000,00** e **Fica perdoado: R$ 500,00**.
- [ ] **8c.4** Digite `600,00` no valor: aparece "O valor não pode passar do sugerido". Toque em
      **Perdoar tudo**: o valor vira `0,00` e **Fica perdoado** vira R$ 1.000,00. Toque em **Usar o
      sugerido**.
- [ ] **8c.5** Toque em **Revisar quitação com perdão** sem motivo: o campo **Motivo** fica vermelho.
      Escreva `Falecimento do cliente` e revise: aparece **Você recebe agora: R$ 500,00** e **Fica
      perdoado: R$ 500,00**. O botão **Confirmar quitação com perdão** só funciona depois de marcar
      "Confirmo que vou receber…".
- [ ] **8c.6** Confirme. O empréstimo mostra **Quitado com perdão**, a faixa "Quitado com perdão em
      … R$ 500,00 perdoados. Motivo: Falecimento do cliente", as parcelas 3ª e 4ª pagas hoje, a 5ª e a
      6ª **Perdoada**, e os pagamentos sem o botão **Estornar**.
- [ ] **8c.7** **Vendas**, no mês do empréstimo: o contrato tem as etiquetas **Perdão** e **Quitado**,
      "Juros R$ 0,00 recebidos de fato" e "recebido R$ 1.000,00, perdoado R$ 500,00"; **Falta
      receber** não inclui nada dele.
- [ ] **8c.8** **Painel**: **Recebido** do mês inclui os R$ 500,00, mas **Juros recebidos no mês** não
      ganha nada com eles. A ficha do cliente mostra as etiquetas **Quitado** e **Perdão**, e a planilha
      **Empréstimos** da exportação tem **Quitado com perdão em**, **Valor perdoado** e **Motivo do
      perdão** preenchidos.

## 9. Painel, backup e histórico

- [ ] **9.0** No **Painel**, toque em **Vendido em (mês)**. A tela **Vendas** mostra o total emprestado no
      período, o gráfico mês a mês (verde = emprestado, dourado = juros) e a lista dos meses. Toque num
      mês: aparecem os contratos daquele mês, com valor, parcelas e juros de cada um.

- [ ] **9.0a** No **Painel**, em **Previsão dos próximos 6 meses**, o primeiro mês é o atual (fundo
      cinza, nome em negrito) e embaixo de cada mês aparece quantas parcelas vencem. Toque numa coluna:
      a dica mostra o valor a receber e as parcelas. **Ver os números** abre a tabela com o total.
      Confira que **Nos próximos 6 meses** + **Depois de (mês)** + **Em atraso (fora da previsão)** dá o
      **Falta receber da carteira ativa** do topo. Dê baixa numa parcela que vence no mês que vem:
      aquele mês diminui pelo valor pago. Uma parcela que atrasa sai do mês e vai para **Em atraso**.

- [ ] **9.1** **Configurações → Exportar e backup → Baixar backup**. Abra o arquivo no Excel ou no
      Google Planilhas: tem abas Sobre, Clientes, Empréstimos, Parcelas, Pagamentos e Contatos, com
      datas e valores em reais.
- [ ] **9.2** Baixe a planilha **Pagamentos (CSV)** e abra no Excel: os centavos aparecem com vírgula.
- [ ] **9.3** **Configurações → Histórico de alterações** mostra o que você fez hoje, com hora.

## 10. LGPD

- [ ] **10.1** Cadastre um cliente sem empréstimo. Na ficha, em **Dados pessoais (LGPD)**, toque em
      **Baixar os dados deste cliente**: baixa um arquivo `.json`.
- [ ] **10.2** Toque em **Excluir dados pessoais**, digite `EXCLUIR` e confirme. Volta para a lista
      com "Cadastro e arquivos do cliente excluídos." e ele não aparece mais.

## 11. Celular

- [ ] **11.1** Instale o app na tela inicial (README, passo 6). Ele abre com o ícone do logo, sem a
      barra do navegador.
- [ ] **11.2** Nenhuma tela fica cortada nos lados nem precisa rolar para o lado.

## 12. Limpeza

- [ ] **12.1** Se carregou os dados de exemplo, rode `supabase/limpar-exemplos.sql` no SQL Editor.
- [ ] **12.2** Exclua os clientes de teste pela ficha (**Excluir dados pessoais**). Se algum tiver
      empréstimo ativo, cancele o empréstimo antes (no fim da tela do empréstimo). Quem teve
      empréstimo fica na lista como "Titular anonimizado", sem nenhum dado pessoal: é o que a lei
      pede para guardar os valores.
