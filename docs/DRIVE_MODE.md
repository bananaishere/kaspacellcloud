# Ficheiros genéricos e modo Drive

Um ZIP com `index.html` exatamente na raiz abre como website. Um ZIP sem esse
ficheiro abre um explorador com nomes, caminhos e tamanhos dos ficheiros, em PT/EN.
Um `index.html` apenas numa subpasta não transforma o arquivo numa aplicação web.
HTML isolado mantém o comportamento anterior; outros ficheiros isolados usam Drive.

“Descarregar Ficheiro ZIP Original” recupera os bytes do ZIP enviado, sem recomprimir.
O manifesto guarda o arquivo original numa entrada separada, com tamanho, SHA-256
e stripes. A mesma fatiação em células de 128 KiB e o mesmo codec protegem ficheiros
e arquivo original; ambos entram na verificação de integridade e de autoria.
O hash do manifesto vincula também os nomes e metadados. Downloads suportam HEAD
e intervalos de bytes. Ficheiros ativos no Drive são descarregados como anexos.

O preço considera o maior entre o tamanho enviado e o total expandido, sem somar
as duas representações para faturação. Guardar ambas aumenta o armazenamento real.
Mantém-se o limite do piloto de 50 MiB e Micro de 5 MiB; Heavy não permite ainda
500 MiB. ZIPs cifrados, compressões diferentes de store/deflate, caminhos inseguros,
mais de 1000 entradas e expansão acima de 100 MiB são recusados. Não há suporte
a todos os formatos de arquivo comprimido: esta inspeção é específica para ZIP.

Testes cobrem imagens, PDF, texto, binários, ZIP vazio, nomes escapados, MIME,
downloads idênticos, quatro nós desligados, reinício e restauro de backup.
No navegador, o ZIP de demonstração foi descarregado e comparado com o original:
SHA-256 `1d857d3eb2128877cd876569d9723b489354b065883981c4a897c19692d0b8ec`.

Os links são públicos para quem os conhecer. O modo Drive não adiciona cifragem,
permissões privadas ou garantia de disponibilidade fora do laboratório local.
