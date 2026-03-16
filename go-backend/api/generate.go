package api

import (
	"bytes"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"go-backend/service"
	"io"
	"net/http"
)

type StoryboardRequest struct {
	NovelText string `json:"novelText"`
}
type ImageRequest struct {
	Prompt string `json:"prompt"`
}

type PythonImageResponse struct {
	Image string `json:"image"` // data URI
}

func HandlerStoryboard(c *gin.Context) {
	var req StoryboardRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}
	// TODO: 调用 Python 服务生成分镜
	panels, err := service.CallPythonService(req.NovelText)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Python service error: " + err.Error(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"panels": panels,
	})
}

func HandlerImage(c *gin.Context) {
	var req ImageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 转发请求到 Python 服务
	pythonURL := "http://localhost:5000/generate-image"
	jsonData, _ := json.Marshal(req)
	resp, err := http.Post(pythonURL, "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Python service unreachable: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to read Python service response"})
		return
	}

	if resp.StatusCode != http.StatusOK {
		c.JSON(resp.StatusCode, gin.H{"error": "Python service error: " + string(body)})
		return
	}

	var pythonResp PythonImageResponse
	if err := json.Unmarshal(body, &pythonResp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Invalid response from Python service"})
		return
	}

	// 直接返回 data URI
	c.String(http.StatusOK, pythonResp.Image)
}
