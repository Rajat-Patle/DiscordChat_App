package com.substring.chat.Config;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
public class WebSocketEventListener {

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    // Map<roomId, userCount>
    private final Map<String, Integer> roomUserCounts = new ConcurrentHashMap<>();
    // Map<sessionId, roomId>
    private final Map<String, String> sessionRoomMap = new ConcurrentHashMap<>();

    @EventListener
    public void handleWebSocketConnectListener(SessionConnectEvent event) {
        SimpMessageHeaderAccessor headers = SimpMessageHeaderAccessor.wrap(event.getMessage());
        String roomId = headers.getFirstNativeHeader("roomId"); // comes from frontend connect headers
        String sessionId = headers.getSessionId();

        if (roomId != null && !roomId.isEmpty()) {
            sessionRoomMap.put(sessionId, roomId);
            roomUserCounts.merge(roomId, 1, Integer::sum);
            broadcastUserCount(roomId);
        }
    }

    @EventListener
    public void handleWebSocketDisconnectListener(SessionDisconnectEvent event) {
        String sessionId = event.getSessionId();
        String roomId = sessionRoomMap.remove(sessionId);

        if (roomId != null) {
            roomUserCounts.computeIfPresent(roomId, (k, v) -> Math.max(v - 1, 0));
            broadcastUserCount(roomId);
        }
    }

    private void broadcastUserCount(String roomId) {
        int count = roomUserCounts.getOrDefault(roomId, 0);
        messagingTemplate.convertAndSend("/topic/room/" + roomId + "/users", count);
    }
}
