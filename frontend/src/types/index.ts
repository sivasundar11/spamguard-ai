export type ClassificationLabel = 'SPAM' | 'HAM';

export type NavPage =
  | 'dashboard'
  | 'detect'
  | 'bulk'
  | 'history'
  | 'analytics'
  | 'model-info'
  | 'settings';

export interface TokenSignal {
  token: string;
  impact: number;
}

export interface PredictionSignals {
  spam_tokens: TokenSignal[];
  ham_tokens: TokenSignal[];
  surface_observations: string[];
  recognized_tokens: number;
}

export interface PredictResponse {
  id: string | null;
  subject: string;
  prediction: ClassificationLabel;
  confidence: number;
  spam_probability: number;
  ham_probability: number;
  timestamp: string;
  explanation: string;
  signals: PredictionSignals;
}

export interface BulkRowResult {
  row_number: number;
  subject: string;
  content_preview: string;
  prediction: ClassificationLabel;
  confidence: number;
  spam_probability: number;
  timestamp: string;
}

export interface BulkPredictResponse {
  total_processed: number;
  spam_count: number;
  ham_count: number;
  spam_percentage: number;
  saved_to_history: boolean;
  results: BulkRowResult[];
}

export interface HistoryItem {
  id: string;
  subject: string;
  content_preview: string;
  prediction: ClassificationLabel;
  confidence: number;
  spam_probability: number;
  explanation: string;
  source: string;
  timestamp: string;
}

export interface HistoryResponse {
  items: HistoryItem[];
  total: number;
  spam_count: number;
  ham_count: number;
}

export interface DailyStat {
  date: string;
  spam: number;
  ham: number;
  total: number;
}

export interface DistributionItem {
  name: ClassificationLabel;
  value: number;
}

export interface ConfusionMatrixInfo {
  matrix: [[number, number], [number, number]];
  true_negative: number;
  false_positive: number;
  false_negative: number;
  true_positive: number;
  labels: string[];
}

export interface EpochHistoryItem {
  epoch: number;
  loss: number;
  val_loss: number;
  accuracy: number;
  val_accuracy: number;
}

export interface ModelMetrics {
  training_accuracy: number;
  validation_accuracy: number;
  test_accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  confusion_matrix: ConfusionMatrixInfo;
  training_history: EpochHistoryItem[];
}

export interface ModelLayerInfo {
  name: string;
  type: string;
  output_shape: string;
  params: number;
}

export interface ModelInfoResponse {
  algorithm: string;
  framework: string;
  trained_at: string;
  dataset: {
    name: string;
    source: string;
    raw_records: number;
    non_empty_records: number;
    duplicates_removed: number;
    unique_records: number;
    ham_count: number;
    spam_count: number;
    train_size: number;
    validation_size: number;
    test_size: number;
    split_ratio: string;
    preprocessing: string[];
  };
  hyperparameters: {
    max_vocab_size: number;
    actual_vocab_size: number;
    total_word_index: number;
    max_sequence_length: number;
    embedding_dim: number;
    lstm_units: number;
    bidirectional: boolean;
    batch_size: number;
    epochs_trained: number;
    max_epochs: number;
    optimizer: string;
    loss_function: string;
    classification_threshold: number;
  };
  metrics: ModelMetrics;
  architecture: {
    model_name: string;
    layers: ModelLayerInfo[];
    total_params: number;
    trainable_params: number;
    non_trainable_params: number;
  };
}

export interface AnalyticsResponse {
  total_emails: number;
  spam_count: number;
  ham_count: number;
  spam_percentage: number;
  ham_percentage: number;
  average_confidence: number;
  distribution: DistributionItem[];
  daily_counts: DailyStat[];
  recent_emails: HistoryItem[];
  model_performance: Partial<ModelMetrics>;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded';
  service: string;
  model_loaded: boolean;
  database_connected: boolean;
  timestamp: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
