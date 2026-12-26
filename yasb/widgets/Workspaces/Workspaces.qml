pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls
import QtQuick.Shapes
import Yasb
import Yasb.Bar
import Yasb.Widgets

Row {
    id: root
    required property BarBase bar
    readonly property var workspace: desktops.activeWorkspace
    readonly property int monitor: desktops.model.monitorIndex
    readonly property var colors: bar.theme.colors
    // Dividers in a 16 x 16 frame. The picker and bar use the same miniature.
    readonly property var dividers: ({
        BSP: "M8 0V16 M8 8H16 M12 8V16",
        Columns: "M5 0V16 M11 0V16",
        Rows: "M0 5H16 M0 11H16",
        Grid: "M8 0V16 M0 8H16",
        VerticalStack: "M8 0V16 M8 8H16",
        HorizontalStack: "M0 8H16 M8 8V16",
        UltrawideVerticalStack: "M4 0V16 M12 0V16 M12 8H16",
        RightMainVerticalStack: "M8 0V16 M0 8H8",
        Scrolling: "M5 0V16 M11 0V16 M13 6L15 8L13 10"
    })
    readonly property var layouts: Object.keys(dividers)

    component Diagram: Rectangle {
        id: diagram
        required property string layoutName
        required property color ink
        width: 16
        height: 16
        radius: 2
        color: "transparent"
        border.color: ink
        Shape {
            anchors.fill: parent
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: diagram.ink
                fillColor: "transparent"
                PathSvg { path: root.dividers[diagram.layoutName] ?? "" }
            }
        }
    }
    spacing: 12

    KomorebiWorkspaces {
        id: desktops
        bar: root.bar
        height: parent.height
        settings.hideEmptyWorkspaces: true
        visible: !model.connected || model.workspaces.length > 1
    }

    AbstractButton {
        id: picker
        visible: !!root.workspace
        height: parent.height
        hoverEnabled: true
        Accessible.name: "Choose layout or stacked window"
        onClicked: menu.open()

        contentItem: Row {
            spacing: 7
            Diagram {
                anchors.verticalCenter: parent.verticalCenter
                layoutName: root.workspace?.layout ?? ""
                ink: picker.hovered || menu.visible ? root.colors.accent : root.colors.textSecondary
            }
            Label {
                anchors.verticalCenter: parent.verticalCenter
                font: root.bar.theme.bar.font
                color: root.colors.text
                text: root.workspace?.layout ?? ""
            }
        }
    }

    Process {
        id: action
        timeout: 3000
        onFailed: error => console.warn("Komorebi action:", error)
    }

    // A single long-running subscription per bar. The interval is the retry
    // delay after the stream exits, not a timer for querying Komorebi.
    Process {
        id: feed
        command: ["pwsh.exe", "-NoProfile", "-NonInteractive", "-File",
                  Environment.value("USERPROFILE") + "/.config/yasb/widgets/Workspaces/Watch-Stacks.ps1"]
        format: "jsonLines"
        active: desktops.model.connected
        interval: 5000
        property var stacks: []
        onReceived: value => stacks = value
        onFinished: stacks = []
        onFailed: error => {
            stacks = []
            console.warn("Komorebi stack stream:", error)
        }
    }

    readonly property var stack: feed.stacks[monitor]
    readonly property var members: stack?.handles && stack.workspace === workspace?.index
        ? stack.handles.map((hwnd, index) => {
            const icon = icons.workspaces[stack.workspace]?.icons.find(item => item.hwnd === hwnd)
            return { hwnd, title: icon?.title || "Window " + (index + 1),
                     source: icon?.source ?? "", selected: index === stack.selected }
        }) : []

    KomorebiWorkspacesModel {
        id: icons
        screenName: root.bar.screenName
        appIcons: ({ enabledActive: !!root.stack?.handles })
    }

    function selectWindow(hwnd) {
        if (selection.running) return
        selection.target = hwnd
        selection.run()
    }

    // Stack indices can change while the picker is open. Resolve the HWND
    // against a fresh snapshot because Komorebi accepts only an index.
    Process {
        id: selection
        property var target
        command: ["komorebic.exe", "state"]
        format: "json"
        timeout: 3000
        onFailed: error => console.warn("Komorebi selection:", error)
        onFinished: {
            // Komorebi chooses a monitor by pointer position, not the snapshot.
            if (Qt.application.screens.length > 1 && !overMembers.hovered && !overMenu.hovered && !picker.hovered) return
            const spaces = data.monitors.elements[root.monitor]?.workspaces
            if (!spaces || spaces.focused !== root.workspace?.index) return
            const ws = spaces.elements[spaces.focused]
            if (ws.layer !== "Tiling" || ws.maximized_window) return
            const container = ws.monocle_container ?? ws.containers.elements[ws.containers.focused]
            const index = container?.windows.elements.findIndex(win => win.hwnd === target) ?? -1
            if (index < 0) return
            action.command = ["komorebic.exe", "focus-stack-window", String(index)]
            action.run()
        }
    }

    Row {
        visible: root.members.length > 1
        HoverHandler { id: overMembers }
        height: parent.height
        spacing: 3
        Label {
            anchors.verticalCenter: parent.verticalCenter
            font: root.bar.theme.bar.font
            color: root.colors.textSecondary
            text: parent.visible ? (root.stack.selected + 1) + "/" + root.members.length : ""
        }
        Repeater {
            model: root.members.slice(0, 6)
            delegate: AbstractButton {
                id: member
                required property var modelData
                required property int index
                width: 24
                height: parent.height
                hoverEnabled: true
                Accessible.name: modelData.title
                ToolTip.visible: hovered
                ToolTip.text: modelData.title.replace(/</g, "‹")
                onClicked: root.selectWindow(modelData.hwnd)
                Image {
                    id: icon
                    anchors.centerIn: parent
                    width: 16
                    height: 16
                    source: member.modelData.source
                }
                Label {
                    anchors.centerIn: parent
                    visible: icon.status !== Image.Ready
                    color: root.colors.text
                    text: member.index + 1
                }
                Rectangle {
                    anchors.bottom: parent.bottom
                    anchors.bottomMargin: 2
                    width: parent.width
                    height: 2
                    radius: 1
                    visible: member.modelData.selected || member.hovered
                    color: member.modelData.selected ? root.colors.accent : root.colors.textSecondary
                }
            }
        }
    }

    Popup {
        id: menu
        parent: picker
        popupType: Popup.Window
        focus: true
        y: picker.height + 6
        padding: 6
        width: 292
        onOpened: choices.forceActiveFocus()
        Connections {
            target: desktops.model
            function onDataChanged() {
                if (!root.workspace || !desktops.model.connected) menu.close()
            }
        }
        background: Rectangle {
            color: root.bar.theme.bar.background
            border.color: "#35475F"
            radius: 9
        }

        contentItem: ListView {
            id: choices
            HoverHandler { id: overMenu }
            clip: true
            implicitHeight: Math.min(contentHeight, 480)
            model: root.layouts.map(name => ({
                title: name.replace(/([a-z])([A-Z])/g, "$1 $2"),
                selected: root.workspace?.layout === name,
                layout: name
            })).concat(root.members)
            keyNavigationWraps: true
            Keys.onPressed: event => {
                if (event.key === Qt.Key_J) incrementCurrentIndex()
                else if (event.key === Qt.Key_K) decrementCurrentIndex()
                else if (event.key === Qt.Key_Return) currentItem?.click()
                else return
                event.accepted = true
            }

            delegate: ItemDelegate {
                id: entry
                required property int index
                required property var modelData
                width: choices.width
                height: 32
                topInset: 0
                bottomInset: 0
                highlighted: ListView.isCurrentItem
                hoverEnabled: true
                onHoveredChanged: if (hovered) choices.currentIndex = index
                onClicked: {
                    if (modelData.layout) {
                        const layout = modelData.title.toLowerCase().replace(/ /g, "-")
                        action.command = ["komorebic.exe", "workspace-layout",
                                          String(root.monitor), String(root.workspace.index), layout]
                        action.run()
                        menu.close()
                    } else {
                        // Komorebi picks the monitor under the pointer, even on Enter.
                        if (Qt.application.screens.length > 1 && !overMenu.hovered && !picker.hovered) return
                        root.selectWindow(modelData.hwnd)
                        menu.close()
                    }
                }
                background: Rectangle {
                    radius: 5
                    color: entry.highlighted ? root.colors.hover : "transparent"
                    Rectangle {
                        visible: entry.index === root.layouts.length
                        height: 1
                        width: parent.width
                        color: "#35475F"
                    }
                }
                contentItem: Label {
                    font: root.bar.theme.bar.font
                    color: entry.modelData.selected ? root.colors.accent : root.colors.text
                    textFormat: Text.PlainText
                    elide: Text.ElideRight
                    leftPadding: 27
                    text: entry.modelData.title
                    Diagram {
                        anchors.verticalCenter: parent.verticalCenter
                        visible: !!entry.modelData.layout
                        layoutName: entry.modelData.layout ?? ""
                        ink: parent.color
                    }
                    Image {
                        anchors.verticalCenter: parent.verticalCenter
                        width: 16
                        height: 16
                        source: entry.modelData.source ?? ""
                    }
                }
            }
        }
    }
}
