import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import type { Map as LeafletMap, Marker } from "leaflet";
import type { DeliveryLocation } from "@/lib/types";

type Props = {
  value: DeliveryLocation | undefined;
  onChange?: ((point?: DeliveryLocation) => void) | undefined;
};

export function DeliveryPin({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  if (!value && !onChange) return null;
  return (
    <div className="mt-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-4">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <MapPin className="size-4" />
          {open
            ? "Close map"
            : !onChange
              ? "View delivery pin"
              : value
                ? "Edit delivery pin"
                : "Pin on map (optional)"}
        </button>
        {value && onChange && (
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
          >
            Remove pin
          </button>
        )}
      </div>
      {value && (
        <p className="text-xs text-muted-foreground">
          Delivery pin · {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </p>
      )}
      {open && <PinMap value={value} onChange={onChange} />}
    </div>
  );
}

function PinMap({ value, onChange }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const request = useRef(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState(false);
  const initial = useRef(value);
  useEffect(() => {
    let disposed = false;
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")])
      .then(([L]) => {
        if (disposed || !container.current) return;
        const instance = L.map(container.current, {
          scrollWheelZoom: false,
          minZoom: 2,
          maxZoom: 19,
        }).setView(initial.current ?? [33.6, 73.05], initial.current ? 17 : 12);
        map.current = instance;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
          referrerPolicy: "origin",
          updateWhenIdle: true,
          maxZoom: 19,
        })
          .on("tileerror", () => setFailed(true))
          .addTo(instance);
        const pin = L.marker(initial.current ?? instance.getCenter(), {
          draggable: !!onChange,
          title: "Delivery location",
          icon: L.divIcon({
            className: "",
            iconSize: [26, 26],
            iconAnchor: [13, 26],
            html: '<div style="background:#c42a16;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);width:26px;height:26px;box-shadow:0 1px 5px #333"></div>',
          }),
        });
        marker.current = pin;
        if (initial.current) pin.addTo(instance);
        if (onChange) {
          const select = (point: import("leaflet").LatLng) => {
            request.current++;
            setLocating(false);
            setGpsError(false);
            const { lat, lng } = point.wrap();
            onChange({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) });
          };
          instance.on("click", (e) => select(e.latlng));
          pin.on("dragend", () => select(pin.getLatLng()));
        }
        setLoading(false);
      })
      .catch(() => {
        if (!disposed) {
          setFailed(true);
          setLoading(false);
        }
      });
    return () => {
      disposed = true;
      request.current = -1;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, [onChange]);

  useEffect(() => {
    if (value && map.current && marker.current) {
      marker.current.setLatLng(value).addTo(map.current);
    }
  }, [value, loading]);

  function locate() {
    if (!navigator.geolocation || !onChange) {
      setGpsError(true);
      return;
    }
    const id = ++request.current;
    setLocating(true);
    setGpsError(false);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== request.current) return;
        setLocating(false);
        const point = { lat: +coords.latitude.toFixed(6), lng: +coords.longitude.toFixed(6) };
        map.current?.setView(point, 17);
        onChange(point);
      },
      () => {
        if (id === request.current) {
          setLocating(false);
          setGpsError(true);
        }
      },
      { timeout: 10000, enableHighAccuracy: true },
    );
  }

  return (
    <div className="mt-2 space-y-2">
      {onChange && (
        <>
          <p className="text-xs text-muted-foreground">
            Tap the map or drag the pin to your entrance. Check the pin before ordering. It’s shared
            with the store for this delivery.
          </p>
          <button
            type="button"
            onClick={locate}
            disabled={loading || locating}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 font-semibold"
          >
            <LocateFixed className="size-4" />
            {locating ? "Locating…" : "Use my location"}
          </button>
        </>
      )}
      {gpsError && (
        <p role="status">Location unavailable. Tap the map or use your written address.</p>
      )}
      {loading && <p role="status">Loading map…</p>}
      {failed && (
        <p role="status">
          Map unavailable or incomplete.{" "}
          {onChange
            ? "You can still order with your written address."
            : "Use the coordinates above."}
        </p>
      )}
      <div
        ref={container}
        aria-label="Delivery map"
        className="relative isolate h-64 w-full overflow-hidden rounded-xl"
      />
    </div>
  );
}
