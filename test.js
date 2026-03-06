import parse from './index.js';

const code = `
const API_KEY = "1234567890abcdefghij1234567890";
const baseURL = "https://api.exemplo.com";
const secretToken = "sk_live_1234567890abcdef";

function getUser(id) {
  return fetch(\`\${baseURL}/users/\${id}\`, {
    headers: { 
      'Authorization': \`Bearer \${API_KEY}\`,
      'X-API-Key': API_KEY 
    }
  });
}

const getPosts = async () => {
  try {
    const response = await axios.get('https://api.exemplo.com/posts', {
      headers: { 'Authorization': 'Bearer ' + secretToken }
    });
    return response.data;
  } catch (error) {
    console.error('Erro:', error);
  }
};

const createPost = (data) => {
  return axios.post('https://api.exemplo.com/posts', data, {
    headers: { 'Authorization': 'Bearer ' + secretToken }
  });
};

export { getUser, getPosts, createPost };
`;

// Criar instância do parser
const parser = parse(code);

console.log('=== VARIÁVEIS ===');
console.log(parser.vars());

console.log('\n=== APIS ===');
console.log(parser.apis());

console.log('\n=== ROTAS ===');
console.log(parser.routes());

console.log('\n=== CHAVES EXPOSTAS ===');
console.log(parser.keys());

console.log('\n=== FUNÇÕES ===');
console.log(parser.funcs().map(f => ({ name: f.name, line: f.line })));

console.log('\n=== EXPORTS ===');
console.log(parser.exports());

console.log('\n=== TEM FETCH? ===');
console.log(parser.has('fetch'));

console.log('\n=== LINHA 1 ===');
console.log(parser.lines(1));

console.log('\n=== LINHAS 2-4 ===');
console.log(parser.lines(2, 4));