
import {
  onCLS,
  onINP,
  onLCP,
  onFCP,
  onTTFB,
  type Metric,
} from 'web-vitals';

let initialized = false;

function reportMetric(metric: Metric): void {
  if (import.meta.env.DEV) {
    console.info('[Web Vitals]', {
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      id: metric.id,
    });
  }
}

export function reportWebVitals(): void {
  if (initialized) {
    return;
  }

  initialized = true;

  onCLS(reportMetric);
  onINP(reportMetric);
  onLCP(reportMetric);
  onFCP(reportMetric);
  onTTFB(reportMetric);
}
