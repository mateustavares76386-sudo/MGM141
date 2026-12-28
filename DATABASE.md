# Banco de Dados do Desenvolvedor — Bloco Vivo: Steve vs Zumbis

O banco de dados **Firebase Firestore** é mantido **fora da interface do jogo** — jogadores nunca veem botões ou painéis de administração durante a partida.

## Como acessar

1. **Firebase Console (edição direta nas coleções):**
   https://console.firebase.google.com/project/zinc-voyager-plhpf/firestore/databases/ai-studio-skibidizombie-a4b7d73d-b7a6-4b19-b7c5-1fadea8054f8/data
2. **Console Web Isolado do Desenvolvedor:**
   Abra o endereço do app adicionando **`/#dev`** (ou **`?dev=1`**) ao final da URL e entre com uma conta Google autorizada.

## Controle de acesso (`firestore.rules`)

- Proprietário inicial: `mateustavares76386@gmail.com` (com `email_verified == true`).
- Outros desenvolvedores: adicione um documento em **`developers/{uid}`** com os campos `uid`, `email`, `addedBy`, `note` e `createdAt`.
- Jogadores comuns só leem o próprio documento `users/{uid}`, escolhem entre personagens já desbloqueados e sincronizam o resultado ao fim da partida (bloqueados de alterar `banned`, `banReason`, `items` ou `unlockedCharacters`).

## Coleções do Firestore

### `users/{uid}`
| Campo | Tipo | Descrição |
| --- | --- | --- |
| `uid` | string | ID do usuário no Firebase Auth |
| `displayName` | string | Nome exibido no jogo (máx. 80) |
| `email` | string | E-mail Google (máx. 160) |
| `banned` | boolean | `true` bloqueia o jogador em tempo real |
| `banReason` | string | Motivo exibido na tela de banimento (máx. 240) |
| `points` | number | Saldo de pontos (`0` a `100000000`) |
| `bestScore` | number | Melhor pontuação registrada |
| `bestWave` | number | Maior onda alcançada (`1` a `9999`) |
| `activeCharacter` | string | Personagem equipado (deve estar em `unlockedCharacters`) |
| `unlockedCharacters` | string[] | Lista de personagens liberados (mín. 1) |
| `items` | string[] | Lista de itens concedidos |
| `createdAt` | timestamp | Data de criação |
| `updatedAt` | timestamp | Última atualização |

### `developers/{uid}`
Autoriza desenvolvedores adicionais a editar `users` e consultar `audit_logs`.

### `audit_logs/{logId}`
Registro imutável (somente criação e leitura por desenvolvedores) de todas as ações administrativas.

## IDs válidos para edição direta

- **Personagens (`unlockedCharacters` / `activeCharacter`):**
  `steve`, `alex`, `knight`, `gold`, `nether`, `zombie_hunter`
- **Itens (`items`):**
  - Espadas (a melhor é equipada automaticamente no slot único): `diamond_sword`, `golden_sword`, `emerald_sword`, `netherite_sword`
  - Bônus passivos: `flame_blade` (fogo inato), `vitality_charm` (+2 corações), `swift_boots` (+16% velocidade), `iron_crest` (-1 dano recebido, mín. 1)
