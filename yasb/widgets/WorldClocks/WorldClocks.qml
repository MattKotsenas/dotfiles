pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls
import Yasb
import Yasb.Bar

Row {
    id: root
    required property BarBase bar
    spacing: 16

    TimeZones { id: zones }

    Timer {
        id: minute
        running: true
        triggeredOnStart: true
        repeat: true
        property string today

        onTriggered: {
            today = zones.format("America/Los_Angeles", "yyyyMMdd", "C")
            for (let i = 0; i < clocks.count; ++i)
                clocks.itemAt(i).refresh()
            interval = 60000 - Date.now() % 60000
        }
    }

    Repeater {
        id: clocks
        model: [
            ["", "America/Los_Angeles", "ddd, MMM d   h:mm AP"],
            ["UTC", "UTC", "HH:mm"],
            ["IDC", "Asia/Kolkata", "HH:mm"],
            ["ILDC", "Asia/Tel_Aviv", "HH:mm"],
            ["PRG", "Europe/Prague", "HH:mm"]
        ]

        delegate: Label {
            required property var modelData
            anchors.verticalCenter: parent.verticalCenter
            font: root.bar.theme.bar.font
            color: root.bar.theme.colors.text
            textFormat: Text.RichText

            function refresh() {
                const [name, zone, format] = modelData
                const colors = root.bar.theme.colors
                const nextDay = zones.format(zone, "yyyyMMdd", "C") > minute.today
                const label = name ? `<font color="${colors.textSecondary}" size="2">${name}</font> ` : ""
                const tomorrow = nextDay ? `<sup style="color:${colors.accent}">+1</sup>` : ""
                text = label + zones.format(zone, format, "en_US") + tomorrow
            }
        }
    }
}
