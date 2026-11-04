const explanations={
 TWO_PENDING_UPLOADS_LIMIT:'Existem dois uploads em curso ou pausados. Seleciona o mesmo ficheiro e a mesma carteira para retomar um deles; não repitas o pagamento.',
 ZIP_TOO_MANY_FILES:'Este ZIP excede o limite atual de 1.000 entradas. Para publicar um site, comprime apenas os ficheiros compilados (por exemplo, a pasta dist), sem node_modules, .git ou cópias de desenvolvimento. Para guardar o arquivo inteiro sem o descompactar, usa o percurso P2P direto em Nós.',
 ZIP_DIRECTORY_LIMIT:'O índice interno deste ZIP excede 4 MiB. Publica apenas os ficheiros necessários ou guarda o ZIP sem descompactar através do percurso P2P direto em Nós.',
 ZIP_EXPANDED_LIMIT_EXCEEDED:'O conteúdo descomprimido do ZIP excede 5 GiB. Nenhum pagamento foi solicitado.',
 ZIP_INVALID_DIRECTORY:'O ZIP tem um índice inválido ou incompleto. Volta a criar o arquivo antes de o selecionar.',
};
export const uploadError=error=>explanations[typeof error==='string'?error:error?.message]||(typeof error==='string'?error:error?.message)||'Falha ao validar o ficheiro.';
export const uploadEnglish={
 [explanations.TWO_PENDING_UPLOADS_LIMIT]:'Two uploads are in progress or paused. Select the same file and wallet to resume one; do not repeat the payment.',
 [explanations.ZIP_TOO_MANY_FILES]:'This ZIP exceeds the current 1,000-entry limit. To publish a website, ZIP only the compiled files (for example, dist), without node_modules, .git or development copies. To store the entire archive without unpacking it, use the direct P2P path in Nodes.',
 [explanations.ZIP_DIRECTORY_LIMIT]:'This ZIP’s internal directory exceeds 4 MiB. Publish only the files you need or store the ZIP without unpacking it using the direct P2P path in Nodes.',
 [explanations.ZIP_EXPANDED_LIMIT_EXCEEDED]:'The expanded ZIP contents exceed 5 GiB. No payment was requested.',
 [explanations.ZIP_INVALID_DIRECTORY]:'The ZIP directory is invalid or incomplete. Recreate the archive before selecting it.',
 'ZIP para abrir no gateway: até 1.000 entradas e índice interno até 4 MiB. Para sites, carrega a versão compilada sem node_modules nem .git.':'ZIP for gateway browsing: up to 1,000 entries and a 4 MiB internal directory. For websites, upload the compiled build without node_modules or .git.',
};
