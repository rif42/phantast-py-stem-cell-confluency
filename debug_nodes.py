import sys
sys.path.insert(0, '.')

# Simulate what PipelineStackWidget._load_available_nodes() does
from src.core.steps import STEP_REGISTRY

available_nodes = []
for step_name, step_meta in STEP_REGISTRY.items():
    node_info = {
        'type': step_name,
        'name': step_meta.name.replace('_', ' ').title(),
        'description': step_meta.description,
        'icon': step_meta.icon,
        'category': step_meta.category,
        'parameters': [
            {
                'name': p.name,
                'type': p.type,
                'default': p.default,
                'min': p.min,
                'max': p.max,
                'step': p.step,
                'description': p.description,
            }
            for p in step_meta.parameters
        ],
    }
    available_nodes.append(node_info)

print('Total available nodes:', len(available_nodes))
for node in available_nodes:
    print(f"  - {node['type']}: {node['name']} (category: {node['category']})")
