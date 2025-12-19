import os
import re

# Diretório do projeto
project_dir = r"c:\Users\Ycaro\Desktop\SITES\App - GP Enviroment\god-provider-app\src\pages"

# Padrão para encontrar alert()
alert_pattern = r"alert\(['\"](.+?)['\"]\)"
alert_pattern_with_concat = r"alert\(['\"](.+?)['\"] \+ (.+?)\)"
alert_pattern_template = r"alert\(`(.+?)`\)"

def replace_alerts_in_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    original_content = content
    
    # Check if file already imports useNotification
    has_notification_import = 'useNotification' in content
    has_notification_hook = 'showNotification' in content
    
    # Add import if needed
    if not has_notification_import and 'alert(' in content:
        # Find the last import statement
        import_pattern = r"(import .+ from .+;)\n"
        imports = list(re.finditer(import_pattern, content))
        if imports:
            last_import = imports[-1]
            insert_pos = last_import.end()
            content = content[:insert_pos] + "import { useNotification } from '../contexts/NotificationContext';\n" + content[insert_pos:]
    
    # Add hook if needed
    if not has_notification_hook and 'alert(' in content:
        # Find the component function
        component_pattern = r"(export default function \w+\(\) \{)\n(    const .+)"
        match = re.search(component_pattern, content)
        if match:
            insert_pos = match.end(1) + 1
            content = content[:insert_pos] + "    const { showNotification } = useNotification();\n" + content[insert_pos:]
    
    # Replace alert() calls
    # Pattern 1: Simple string
    content = re.sub(
        r"alert\(['\"](.+?)['\"]\)",
        lambda m: f"showNotification('{m.group(1)}')" if 'sucesso' in m.group(1).lower() or 'criado' in m.group(1).lower() or 'atualizado' in m.group(1).lower() or 'excluído' in m.group(1).lower() else f"showNotification('{m.group(1)}', 'error')",
        content
    )
    
    # Pattern 2: String concatenation
    content = re.sub(
        r"alert\(['\"](.+?)['\"] \+ (.+?)\)",
        lambda m: f"showNotification('{m.group(1)}' + {m.group(2)}, 'error')",
        content
    )
    
    # Pattern 3: Template literals
    content = re.sub(
        r"alert\(`(.+?)`\)",
        lambda m: f"showNotification(`{m.group(1)}`" + (", 'error'" if 'erro' in m.group(1).lower() else "") + ")",
        content
    )
    
    if content != original_content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        return True
    return False

# Process all .tsx files
changed_files = []
for filename in os.listdir(project_dir):
    if filename.endswith('.tsx'):
        filepath = os.path.join(project_dir, filename)
        if replace_alerts_in_file(filepath):
            changed_files.append(filename)

print(f"Modified {len(changed_files)} files:")
for f in changed_files:
    print(f"  - {f}")
