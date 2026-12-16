# NextEnergy

Stundenpreise Ihres dynamischen NextEnergy-Stromvertrags (Niederlande) in Gladys: ein Preissensor, Szenen, die auf den Preis reagieren, ein Dashboard-Widget und die Preisberechnung Ihres Energievertrags.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **NextEnergy** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **Benutzername** und **Passwort**: die Zugangsdaten Ihres NextEnergy-Kundenkontos (wie in der NextEnergy-App). Das Passwort wird als Geheimnis gespeichert.
- **Angezeigter Preis**: **Market+** ist der Gesamtpreis (Marktpreis, Energiesteuer und MwSt.), **Market** der reine Börsenpreis.

Speichern Sie und nutzen Sie dann **NextEnergy-Verbindung testen**: Die Integration meldet sich an und zeigt den aktuellen Preis.

NextEnergy hat keine öffentliche API. Die Integration liest die Preise über das Kundenportal, wie es die App tut. Ändert NextEnergy sein Portal, kann die Integration bis zu einem Update ausfallen.

## Verwendung

Suchen Sie im Tab **Geräte** und fügen Sie das Gerät **NextEnergy dynamic contract** hinzu. Es zeigt den Preis der aktuellen und der nächsten Stunde, den niedrigsten, höchsten und durchschnittlichen Preis des Tages (EUR/kWh) und den Gaspreis. Die Preise werden jede Minute geprüft; das Portal wird nur abgefragt, wenn ein Tag fehlt (die Preise von morgen erscheinen am Nachmittag).

### Energievertrag

Wählen Sie im Assistenten für Energieverträge von Gladys die Vorlage **NextEnergy dynamischer Vertrag**. Gladys bewertet Ihren Verbrauch dann mit dem NextEnergy-Preis jeder Stunde. Ein negativer Preis (eine Gutschrift) wird mit 0 berechnet.

## Szenen und Dashboards

**Auslöser**

- **Stundenpreis geändert**: bei jeder neuen Stunde. Filter: Sensor und Preisstufe (günstig, normal, teuer: das untere und obere Drittel der Tagesspanne). Variablen: Preis, nächster Preis, Stufe, Stunde.
- **Negativer Preis**: Der Preis der neuen Stunde liegt unter null. Gleiche Variablen.

**Aktionen**

- **Preise aktualisieren**: liest die Preise erneut. Ausgaben: Preis, Stufe.
- **Günstigste Stunden finden**: die günstigste Folge aufeinanderfolgender Stunden (1 bis 12) ab jetzt, unter den heute und morgen bekannten Preisen. Ausgaben: Beginn, Ende (ISO-Daten) und Durchschnittspreis.

**Widget**: **Strompreise heute** zeigt den aktuellen Preis live, die Tageskurve, die Stufe, die nächste Stunde, die günstigste und teuerste Stunde sowie eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-nextenergy/issues).
