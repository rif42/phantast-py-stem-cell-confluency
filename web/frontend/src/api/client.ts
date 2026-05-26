import type { PipelineNode } from '../types';

const API_BASE = 'http://localhost:8000/api';

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  private async request(method: string, path: string, body?: unknown): Promise<any> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;

    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw new Error('Network error. Backend may be offline.');
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async register(email: string, password: string) {
    return this.request('POST', '/auth/register', { email, password });
  }

  async login(email: string, password: string) {
    return this.request('POST', '/auth/login', { email, password });
  }

  async me() {
    return this.request('GET', '/auth/me');
  }

  async listPipelines() {
    return this.request('GET', '/pipelines');
  }

  async savePipeline(name: string, nodes: PipelineNode[]) {
    return this.request('POST', '/pipelines', { name, nodes_json: JSON.stringify(nodes) });
  }

  async updatePipeline(id: number, name: string, nodes: PipelineNode[]) {
    return this.request('PUT', `/pipelines/${id}`, { name, nodes_json: JSON.stringify(nodes) });
  }

  async deletePipeline(id: number) {
    return this.request('DELETE', `/pipelines/${id}`);
  }

  async listResults() {
    return this.request('GET', '/results');
  }

  async saveResult(imageName: string, confluency: number, metadata: Record<string, unknown>) {
    return this.request('POST', '/results', {
      image_name: imageName,
      confluency,
      metadata_json: JSON.stringify(metadata),
    });
  }
}

export const api = new ApiClient();
