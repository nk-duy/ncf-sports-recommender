export type DateRangeKey = '7d' | '30d' | '12m' | 'all';

export interface DashboardKpis {
  total_revenue: number;
  revenue_growth_percent: number | null;
  gross_profit: number;
  gross_margin_percent: number;
  used_fallback_cost_items: number;
  total_orders: number;
  valid_orders: number;
  cancelled_orders: number;
  cancel_rate_percent: number;
  pending_orders: number;
  aov: number;
  low_stock_count: number;
  out_of_stock_count: number;
  critical_stock_count: number;
  slow_moving_count: number;
  total_active_products: number;
  total_users: number;
}

export interface RevenueProfitPoint {
  key: string;
  label: string;
  revenue: number;
  gross_profit: number;
  margin_percent: number;
  orders: number;
}

export interface CategoryRevenuePoint {
  name: string;
  revenue: number;
  gross_profit: number;
  quantity_sold: number;
  share_percent: number;
}

export interface TopProductAnalyticsItem {
  rank: number;
  product_id: string;
  name: string;
  short_name: string;
  sport_type: string;
  image_url: string;
  stock: number;
  is_active: boolean;
  quantity_sold: number;
  revenue: number;
  gross_profit: number;
  margin_percent: number;
}

export interface LowStockAlertItem {
  product_id: string;
  name: string;
  sport_type: string;
  image_url: string;
  price: number;
  import_price: number;
  stock: number;
}

export interface SlowMovingAlertItem {
  product_id: string;
  name: string;
  sport_type: string;
  image_url: string;
  price: number;
  import_price: number;
  stock: number;
  sold_30d: number;
  discount_percent: number;
  inventory_value: number;
}

export interface ConversionFunnelStep {
  key: 'view' | 'add_to_cart' | 'purchase' | string;
  label: string;
  detail: string;
  count: number;
  conversion_from_prev: number;
  conversion_from_top: number;
}

export interface ConversionFunnelData {
  total_interactions_in_range: number;
  total_interactions_all_time: number;
  overall_conversion_rate: number;
  raw_breakdown: {
    view: number;
    click: number;
    add_to_cart: number;
    wishlist: number;
    purchase_interactions: number;
    valid_orders: number;
  };
  steps: ConversionFunnelStep[];
}

export interface DashboardAnalyticsResponse {
  range: DateRangeKey;
  granularity: 'day' | 'month';
  generated_at: string;
  kpis: DashboardKpis;
  revenue_profit_series: RevenueProfitPoint[];
  category_revenue: CategoryRevenuePoint[];
  top_products: TopProductAnalyticsItem[];
  inventory_alerts: {
    low_stock: LowStockAlertItem[];
    slow_moving: SlowMovingAlertItem[];
  };
  conversion_funnel: ConversionFunnelData;
}

// Giữ lại các kiểu tương thích cho các component phụ cũ nếu còn tham chiếu
export type ChartViewMode = 'revenue' | 'orders';

export interface DashboardProduct {
  _id?: string;
  id?: string;
  product_id: string;
  name: string;
  price: number;
  image_url: string;
  category?: string[] | string;
  stock?: number;
}

export interface DashboardOrderItem {
  product_id?: string;
  product_name?: string;
  price?: number;
  quantity?: number;
}

export interface DashboardShippingAddress {
  full_name?: string;
  phone?: string;
  address?: string;
}

export interface DashboardOrder {
  _id?: string;
  id?: string;
  order_id?: string;
  customer_name?: string;
  shipping_address?: DashboardShippingAddress;
  total_amount?: number;
  status?: string;
  payment_method?: string;
  created_at?: string;
  items?: DashboardOrderItem[];
}

export interface DashboardStats {
  totalProducts: number;
  totalOrders: number;
  revenue: number;
  totalUsers: number;
  aov: number;
}

export interface RevenueMonthPoint {
  year: number;
  month: number;
  name: string;
  revenue: number;
  orders: number;
}

export interface CategorySharePoint {
  name: string;
  value: number;
}

export interface TopSellingProductItem {
  quantity: number;
  revenue: number;
  product: DashboardProduct;
}

export interface OrderStatusPipeline {
  pending: number;
  processing: number;
  shipping: number;
  completed: number;
  cancelled: number;
  total: number;
}

export interface PaymentMethodPoint {
  name: string;
  value: number;
}

export interface AiModelInfo {
  model_name?: string;
  num_users?: number;
  num_items?: number;
  last_trained?: string;
  metrics?: {
    negative_sampling_ratio?: string;
    hit_rate_at_10?: string | number;
    ndcg_at_10?: string | number;
  };
}

export interface AiOnlineMetrics {
  ctr: number;
  conversion_rate: number;
  ai_revenue_share: number;
  ai_revenue: number;
  hit_rate_at_10: string;
  ndcg_at_10: string;
  total_interactions: number;
}

export interface AiTrainingStatus {
  is_training: boolean;
  progress?: number;
  current_epoch?: number;
  total_epochs?: number;
  current_loss?: number;
  message?: string;
  error?: string | null;
  metrics?: {
    hit_rate_at_10?: string | number;
    ndcg_at_10?: string | number;
  };
}

export interface DatasetSummary {
  num_users: number;
  num_items: number;
  positive_pairs?: number;
  total_interactions: number;
  train_samples: number;
  test_instances: number;
  sparsity_percent: number;
}

export interface ModelHyperparameters {
  embedding_dim_gmf: number;
  embedding_dim_mlp: number;
  total_embedding_dim: number;
  mlp_layers: number[];
  negative_sampling_ratio: string;
  test_negatives: number;
  optimizer: string;
  loss_function: string;
  epochs: number;
  batch_size: number;
  inference_latency_ms: number;
  random_seed?: number;
}

export interface ModelEvaluationSummary {
  final_bce_loss: number;
  hr_at_8: number;
  ndcg_at_8: number;
  hr_at_10: number;
  ndcg_at_10: number;
  pure_ncf_hr_at_8?: number;
  pure_ncf_ndcg_at_8?: number;
  pure_ncf_hr_at_10?: number;
  pure_ncf_ndcg_at_10?: number;
  inference_latency_ms: number;
  evaluation_protocol?: string;
}

export interface EpochMetricPoint {
  epoch: number;
  bce_loss: number;
  hr_at_8: number;
  ndcg_at_8: number;
  hr_at_10?: number;
  ndcg_at_10?: number;
  pure_hr_at_8?: number;
  pure_ndcg_at_8?: number;
}

export interface BenchmarkComparisonRow {
  method: string;
  name?: string;
  description: string;
  hr_at_8: number;
  ndcg_at_8: number;
  hr_at_10?: number;
  ndcg_at_10?: number;
  bce_loss: number;
  latency_ms?: number;
  pure_hr_at_8?: number;
  pure_ndcg_at_8?: number;
  is_best?: boolean;
}

export interface EvaluationMetricsData {
  trained_at?: string;
  total_training_time_sec?: number;
  dataset_summary?: DatasetSummary;
  hyperparameters?: ModelHyperparameters;
  evaluation_metrics?: ModelEvaluationSummary;
  epoch_history?: EpochMetricPoint[];
  benchmark_comparison?: BenchmarkComparisonRow[];
}

