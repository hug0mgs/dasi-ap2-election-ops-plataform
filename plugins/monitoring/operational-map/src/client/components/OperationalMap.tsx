import { useEffect, useRef, useState } from "react";
import { latLngBounds } from "leaflet";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import { Button } from "@eops/ui";
import type { OperationalMapFeature } from "../../shared/types/operational-map";
import { CLUSTER_THRESHOLD, clusterFeatures } from "../utils/clusterFeatures";
import { MapCluster } from "./MapCluster";
import { MapMarker } from "./MapMarker";
import styles from "../styles/map.module.css";

const DEFAULT_CENTER: [number, number] = [-1.4558, -48.4902];
const CLUSTER_CELL_SIZE = 0.05;

function MapViewSync({ features, fullscreen }: { features: OperationalMapFeature[]; fullscreen: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (features.length === 0) {
      map.setView(DEFAULT_CENTER, 11);
      return;
    }

    const bounds = latLngBounds(features.map(({ latitude, longitude }) => [latitude, longitude]));
    map.fitBounds(bounds, { maxZoom: 15, padding: [28, 28] });
  }, [map, features]);
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => window.clearTimeout(timer);
  }, [map, fullscreen]);
  return null;
}

export function OperationalMap({ features, selectedId, onSelect }: { features: OperationalMapFeature[]; selectedId?: string; onSelect: (feature: OperationalMapFeature) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const handler = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void containerRef.current?.requestFullscreen?.();
  };

  const center: [number, number] = features[0] ? [features[0].latitude, features[0].longitude] : DEFAULT_CENTER;
  const clusters = features.length > Math.max(CLUSTER_THRESHOLD, 100) ? clusterFeatures(features, CLUSTER_CELL_SIZE) : null;

  return (
    <div ref={containerRef} className={`${styles.mapContainer} ${fullscreen ? styles.fullscreen : ""}`}>
      <Button className={styles.fullscreenButton} secondary onClick={toggleFullscreen}>
        {fullscreen ? "Sair da tela cheia" : "Tela cheia"}
      </Button>
      <MapContainer className={styles.map} center={center} zoom={11} scrollWheelZoom>
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapViewSync features={features} fullscreen={fullscreen} />
        {clusters
          ? clusters.map((cluster) => <MapCluster key={cluster.id} cluster={cluster} />)
          : features.map((feature) => (
              <MapMarker key={feature.id} feature={feature} selected={feature.id === selectedId} onSelect={onSelect} />
            ))}
      </MapContainer>
    </div>
  );
}
