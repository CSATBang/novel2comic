package service

import (
	"bytes"
	"encoding/json"
	"net/http"
)

type Panel struct {
	Description  string `json:"description"`
	VisualPrompt string `json:"visualPrompt"`
}
type StoryboardResponse struct {
	Panels []Panel `json:"panels"`
}

// CallPythonStoryboard 调用 Python 服务的 /generate-storyboard 接口
func CallPythonService(novelText string) ([]Panel, error) {

	pythonURL := "http://localhost:5000/generate-storyboard"

	// 准备请求数据
	requestBody, err := json.Marshal(map[string]string{
		"novelText": novelText,
	})
	if err != nil {
		return nil, err
	}
	// 发送请求到 Python 服务
	resp, err := http.Post(pythonURL, "application/json", bytes.NewBuffer(requestBody))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	//解析响应
	var result StoryboardResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}
	return result.Panels, nil
}
