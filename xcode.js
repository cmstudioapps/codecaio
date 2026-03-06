// index.js
import * as parser from '@babel/parser';
import _traverse from '@babel/traverse';
import _generate from '@babel/generator';

const traverse = _traverse.default || _traverse;
const generate = _generate.default || _generate;

class CodeParser {
  constructor(code) {
    this.code = code;
    this.ast = null;
  }

  // Parse o código para AST
  parse() {
    try {
      this.ast = parser.parse(this.code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript', 'classProperties']
      });
      return this;
    } catch (error) {
      throw new Error(`Erro ao parsear código: ${error.message}`);
    }
  }

  // Pega todas as linhas que contém variáveis
  vars() {
    if (!this.ast) this.parse();
    
    const lines = new Set();
    const declarations = [];

    traverse(this.ast, {
      VariableDeclarator: (path) => {
        const start = path.node.loc.start.line;
        const end = path.node.loc.end.line;
        
        for (let i = start; i <= end; i++) {
          lines.add(i);
        }
      }
    });

    Array.from(lines).sort((a, b) => a - b).forEach(lineNum => {
      const lines_array = this.code.split('\n');
      declarations.push(lines_array[lineNum - 1].trim());
    });

    return declarations;
  }

  // Pega todas as chamadas de função
  calls(functionName = null) {
    if (!this.ast) this.parse();
    
    const calls = [];

    traverse(this.ast, {
      CallExpression: (path) => {
        const callee = path.node.callee;
        let name = null;

        if (callee.type === 'Identifier') {
          name = callee.name;
        } else if (callee.type === 'MemberExpression') {
          name = generate(callee).code;
        }

        if (!functionName || name === functionName) {
          calls.push({
            name: name,
            line: path.node.loc.start.line,
            code: generate(path.node).code
          });
        }
      }
    });

    return calls;
  }

  // Pega todas as chamadas fetch/axios
  apis() {
    if (!this.ast) this.parse();
    
    const apis = [];
    const httpMethods = ['get', 'post', 'put', 'delete', 'patch'];

    traverse(this.ast, {
      CallExpression: (path) => {
        const callee = path.node.callee;
        
        // Fetch calls
        if (callee.type === 'Identifier' && callee.name === 'fetch') {
          const url = this._extractUrl(path.node.arguments[0]);
          apis.push({
            type: 'fetch',
            url: url,
            line: path.node.loc.start.line,
            code: generate(path.node).code
          });
        }
        
        // Axios calls
        if (callee.type === 'MemberExpression' && 
            callee.object && 
            callee.object.name === 'axios' && 
            httpMethods.includes(callee.property.name)) {
          const url = this._extractUrl(path.node.arguments[0]);
          apis.push({
            type: 'axios',
            method: callee.property.name,
            url: url,
            line: path.node.loc.start.line,
            code: generate(path.node).code
          });
        }
      }
    });

    return apis;
  }

  // Pega rotas de APIs
  routes() {
    const routes = new Set();
    
    this.apis().forEach(api => {
      if (api.url && typeof api.url === 'string') {
        const urlMatch = api.url.match(/['"`]([^'"`]+)['"`]/);
        routes.add(urlMatch ? urlMatch[1] : api.url);
      }
    });

    return Array.from(routes);
  }

  // Detecta possíveis chaves de API expostas
  keys() {
    const patterns = [
      /['"`][A-Za-z0-9_\-]{20,}['"`]/g,  // Strings longas
      /api[_-]?key['"]?\s*[:=]\s*['"`][^'"`]+['"`]/gi,
      /secret['"]?\s*[:=]\s*['"`][^'"`]+['"`]/gi,
      /token['"]?\s*[:=]\s*['"`][^'"`]+['"`]/gi,
      /password['"]?\s*[:=]\s*['"`][^'"`]+['"`]/gi,
      /auth['"]?\s*[:=]\s*['"`][^'"`]+['"`]/gi
    ];

    const findings = [];
    const lines = this.code.split('\n');

    lines.forEach((line, index) => {
      patterns.forEach(pattern => {
        const matches = line.match(pattern);
        if (matches) {
          matches.forEach(match => {
            findings.push({
              line: index + 1,
              content: line.trim(),
              match: match,
              type: this._classifyKey(match)
            });
          });
        }
      });
    });

    return findings;
  }

  // Pega todas as funções
  funcs() {
    if (!this.ast) this.parse();
    
    const functions = [];

    traverse(this.ast, {
      FunctionDeclaration: (path) => {
        functions.push({
          name: (path.node.id && path.node.id.name) ? path.node.id.name : 'anonymous',
          params: path.node.params.map(p => generate(p).code),
          line: path.node.loc.start.line,
          code: generate(path.node).code
        });
      },
      FunctionExpression: (path) => {
        if (path.parent.type === 'VariableDeclarator') {
          functions.push({
            name: path.parent.id.name,
            params: path.node.params.map(p => generate(p).code),
            line: path.node.loc.start.line,
            code: generate(path.node).code
          });
        }
      },
      ArrowFunctionExpression: (path) => {
        if (path.parent.type === 'VariableDeclarator') {
          functions.push({
            name: path.parent.id.name,
            params: path.node.params.map(p => generate(p).code),
            line: path.node.loc.start.line,
            code: generate(path.node).code
          });
        }
      }
    });

    return functions;
  }

  // Pega todas as imports
  imports() {
    if (!this.ast) this.parse();
    
    const imports = [];

    traverse(this.ast, {
      ImportDeclaration: (path) => {
        imports.push({
          source: path.node.source.value,
          specifiers: path.node.specifiers.map(s => {
            if (s.type === 'ImportDefaultSpecifier') {
              return { type: 'default', name: s.local.name };
            } else if (s.type === 'ImportSpecifier') {
              return { 
                type: 'named', 
                name: s.local.name,
                imported: s.imported.name 
              };
            } else if (s.type === 'ImportNamespaceSpecifier') {
              return { type: 'namespace', name: s.local.name };
            }
          }),
          line: path.node.loc.start.line,
          code: generate(path.node).code
        });
      }
    });

    return imports;
  }

  // Pega todas as exports
  exports() {
    if (!this.ast) this.parse();
    
    const exports = [];

    traverse(this.ast, {
      ExportNamedDeclaration: (path) => {
        exports.push({
          type: 'named',
          declarations: (path.node.declaration && path.node.declaration.declarations)
            ? path.node.declaration.declarations.map(d => d.id.name)
            : undefined,
          line: path.node.loc.start.line,
          code: generate(path.node).code
        });
      },
      ExportDefaultDeclaration: (path) => {
        exports.push({
          type: 'default',
          declaration: generate(path.node.declaration).code,
          line: path.node.loc.start.line,
          code: generate(path.node).code
        });
      }
    });

    return exports;
  }

  // Verifica se existe um padrão específico
  has(pattern) {
    if (pattern instanceof RegExp) {
      return pattern.test(this.code);
    }
    return this.code.includes(pattern);
  }

  // Pega linhas específicas por número ou intervalo
  lines(start, end = null) {
    const allLines = this.code.split('\n');
    
    if (end === null) {
      return allLines[start - 1] || '';
    }
    
    return allLines.slice(start - 1, end).join('\n');
  }

  // Retorna o código completo
  code() {
    return this.code;
  }

  // Retorna todas as linhas do código
  allLines() {
    return this.code.split('\n');
  }

  // Métodos auxiliares privados
  _extractUrl(arg) {
    if (!arg) return null;
    
    if (arg.type === 'StringLiteral') {
      return arg.value;
    } else if (arg.type === 'TemplateLiteral') {
      return arg.quasis.map(q => q.value.raw).join('${...}');
    } else {
      return generate(arg).code;
    }
  }

  _classifyKey(match) {
    match = match.toLowerCase();
    if (match.includes('api') || match.includes('key')) return 'API Key';
    if (match.includes('secret')) return 'Secret';
    if (match.includes('token')) return 'Token';
    if (match.includes('password')) return 'Password';
    if (match.includes('auth')) return 'Auth';
    return 'Potential Secret';
  }
}

// Função de fábrica para criar instância
export default function parse(code) {
  return new CodeParser(code);
}

// Exporta também a classe para casos de uso mais avançados
export { CodeParser };
